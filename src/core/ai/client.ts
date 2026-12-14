import { db, mediaBlob } from "../storage/db";
import { assistantModel, defaultASR } from "./models";
import type { Segment, Transcript } from "../../types";
import { time } from "../../utils/format";

type Progress = {
  status?: string;
  progress?: number;
  file?: string;
  message?: string;
};
interface LoadResult {
  files: string[];
  backend: "wasm" | "webgpu";
}
interface ASRResult {
  text: string;
  chunks?: { text: string; timestamp: [number, number | null] }[];
}
let worker: Worker | undefined;
let sequence = 0;
let busy = false;
let cancellationVersion = 0;
function checkCancelled(version: number) {
  if (version !== cancellationVersion)
    throw new Error("Úloha zrušena. Uložené segmenty zůstávají zachovány.");
}
const pending = new Map<
  number,
  {
    resolve: (value: unknown) => void;
    reject: (error: Error) => void;
    progress?: (value: Progress) => void;
  }
>();
function request<T>(
  data: object,
  progress?: (value: Progress) => void,
): Promise<T> {
  if (!worker) {
    worker = new Worker(
      new URL("../../workers/inference.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = ({
      data: message,
    }: MessageEvent<{ id: number; type: string; payload: unknown }>) => {
      const item = pending.get(message.id);
      if (!item) return;
      if (message.type === "progress")
        item.progress?.(message.payload as Progress);
      else {
        pending.delete(message.id);
        if (message.type === "error")
          item.reject(new Error(String(message.payload)));
        else item.resolve(message.payload);
      }
    };
    worker.onerror = (event) => {
      for (const item of pending.values())
        item.reject(new Error(event.message || "AI worker selhal."));
      pending.clear();
      worker?.terminate();
      worker = undefined;
    };
  }
  const id = ++sequence;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, {
      resolve: (value) => resolve(value as T),
      reject,
      progress,
    });
    worker!.postMessage({ ...data, id });
  });
}
export function cancelAI() {
  cancellationVersion++;
  worker?.terminate();
  worker = undefined;
  for (const item of pending.values())
    item.reject(
      new Error("Úloha zrušena. Uložené segmenty zůstávají zachovány."),
    );
  pending.clear();
}
export async function exclusive<T>(task: () => Promise<T>) {
  if (busy) throw new Error("Jiná AI úloha už běží. Počkejte nebo ji zrušte.");
  busy = true;
  try {
    return await task();
  } finally {
    busy = false;
  }
}
export async function modelAvailable(id: string) {
  const state = await db.models.get(id);
  if (!state?.files.length || !("caches" in globalThis)) return false;
  const cache = await caches.open("voicenote-models-v1");
  return (
    await Promise.all(state.files.map((file) => cache.match(file)))
  ).every(Boolean);
}
export async function downloadModel(
  id: string,
  backend: "wasm" | "webgpu",
  progress: (value: Progress) => void,
) {
  return exclusive(async () => {
    cancelAI();
    const result = await request<LoadResult>(
      { command: "load", model: id, backend, offline: false },
      progress,
    );
    await db.models.put({
      id,
      files: result.files,
      backend: result.backend,
      verifiedAt: Date.now(),
    });
  });
}
export async function removeModel(id: string) {
  if (busy) throw new Error("Nejdříve dokončete nebo zrušte AI úlohu.");
  cancelAI();
  const cache = await caches.open("voicenote-models-v1");
  for (const key of await cache.keys())
    if (key.url.includes(`${id}/`)) await cache.delete(key);
  await db.models.delete(id);
}
export function mergeSegments(
  existing: Segment[],
  incoming: Segment[],
): Segment[] {
  const result = [...existing];
  for (const segment of incoming) {
    const previous = result.at(-1);
    if (
      previous &&
      segment.start < previous.end &&
      segment.text.trim().toLowerCase() === previous.text.trim().toLowerCase()
    )
      continue;
    result.push(segment);
  }
  return result;
}
export async function decodeAudio(blob: Blob) {
  if (blob.size > 250 * 1024 * 1024)
    throw new Error(
      "AI dekódování je zatím omezeno na soubory do 250 MB. Rozdělte záznam lokálně; originál zůstává uložen.",
    );
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    if (decoded.duration > 7200)
      throw new Error("Pro AI přepis rozdělte záznam na části do dvou hodin.");
    const offline = new OfflineAudioContext(
      1,
      Math.ceil(decoded.duration * 16000),
      16000,
    );
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    return (await offline.startRendering()).getChannelData(0);
  } catch (error) {
    if (error instanceof DOMException)
      throw new Error(
        "Prohlížeč nedokáže dekódovat zvuk tohoto souboru. Zkuste WAV, MP3 nebo podporovaný WebM.",
      );
    throw error;
  } finally {
    await context.close();
  }
}
export async function transcribe(
  recordingId: string,
  model = defaultASR,
  language = "czech",
  progress: (percent: number) => void,
) {
  const version = cancellationVersion;
  return exclusive(async () => {
    if (!(await modelAvailable(model)))
      throw new Error("Nejdříve stáhněte a ověřte model ve Správě AI modelů.");
    const state = await db.models.get(model);
    const jobId = crypto.randomUUID();
    await db.jobs.add({
      id: jobId,
      recordingId,
      state: "running",
      progress: 0,
    });
    try {
      const audio = await decodeAudio(await mediaBlob(recordingId));
      checkCancelled(version);
      const previous = await db.transcripts.get(recordingId);
      let transcript: Transcript =
        previous?.model === model && previous.language === language
          ? previous
          : {
              recordingId,
              model,
              language,
              segments: [],
              updatedAt: Date.now(),
              completedSamples: 0,
            };
      const step = 25 * 16000;
      const overlap = 2 * 16000;
      for (
        let start = transcript.completedSamples;
        start < audio.length;
        start += step
      ) {
        checkCancelled(version);
        const offset = Math.max(0, start - overlap);
        const end = Math.min(audio.length, start + step);
        const result = await request<ASRResult>({
          command: "transcribe",
          model,
          backend: state?.backend ?? "wasm",
          offline: true,
          audio: audio.slice(offset, end),
          language,
        });
        const segments = (
          result.chunks ?? [
            {
              text: result.text,
              timestamp: [0, (end - offset) / 16000] as [number, number],
            },
          ]
        )
          .map((c) => ({
            id: crypto.randomUUID(),
            text: c.text.trim(),
            start: offset / 16000 + c.timestamp[0],
            end: offset / 16000 + (c.timestamp[1] ?? (end - offset) / 16000),
          }))
          .filter(
            (c) =>
              c.text && (start === 0 || (c.start + c.end) / 2 >= start / 16000),
          );
        transcript = {
          ...transcript,
          segments: mergeSegments(transcript.segments, segments),
          completedSamples: end,
          updatedAt: Date.now(),
        };
        await db.transcripts.put(transcript);
        const percent = Math.round((end / audio.length) * 100);
        progress(percent);
        await db.jobs.update(jobId, { progress: percent });
      }
      await db.jobs.update(jobId, { state: "done", progress: 100 });
    } catch (error) {
      await db.jobs.update(jobId, {
        state:
          error instanceof Error && error.message.startsWith("Úloha zrušena")
            ? "cancelled"
            : "error",
        error: String(error),
      });
      throw error;
    }
  });
}
export async function assist(
  recordingId: string,
  instruction: string,
  question: string,
  progress: (percent: number) => void,
) {
  const version = cancellationVersion;
  return exclusive(async () => {
    if (!(await modelAvailable(assistantModel)))
      throw new Error(
        "Stáhněte experimentální lokální model Qwen ve Správě AI modelů.",
      );
    const transcript = await db.transcripts.get(recordingId);
    if (!transcript?.segments.length)
      throw new Error("Nejdříve vytvořte nebo napište přepis.");
    const text = transcript.segments
      .map(
        (s) =>
          `[${time(s.start)}] ${s.speaker ? `${s.speaker}: ` : ""}${s.text}`,
      )
      .join("\n");
    const parts = text.match(/[\s\S]{1,4500}/g) ?? [];
    const summaries: string[] = [];
    const state = await db.models.get(assistantModel);
    for (const [index, part] of parts.entries()) {
      checkCancelled(version);
      summaries.push(
        await request<string>({
          command: "generate",
          model: assistantModel,
          backend: state?.backend ?? "wasm",
          offline: true,
          text: part,
          instruction: `${instruction}\n${question}`,
        }),
      );
      progress(Math.round(((index + 1) / parts.length) * 90));
    }
    // Bounded reduction keeps long transcripts within the model context.
    let results = summaries;
    while (results.join("\n").length > 6000 && results.length > 1) {
      checkCancelled(version);
      const next: string[] = [];
      for (let i = 0; i < results.length; i += 2)
        next.push(
          await request<string>({
            command: "generate",
            model: assistantModel,
            backend: state?.backend ?? "wasm",
            offline: true,
            text: results
              .slice(i, i + 2)
              .join("\n")
              .slice(0, 6000),
            instruction:
              "Spoj tyto dílčí zápisy. Zachovej doložená rozhodnutí, úkoly a časové odkazy. Stručně.",
          }),
        );
      results = next;
    }
    const result =
      results.length === 1
        ? results[0]
        : await request<string>({
            command: "generate",
            model: assistantModel,
            backend: state?.backend ?? "wasm",
            offline: true,
            text: results.join("\n").slice(0, 6000),
            instruction,
          });
    const previous = await db.summaries.get(recordingId);
    await db.summaries.put({
      recordingId,
      text: result,
      tasks: previous?.tasks ?? [],
      model: assistantModel,
      updatedAt: Date.now(),
    });
    progress(100);
    return result;
  });
}
