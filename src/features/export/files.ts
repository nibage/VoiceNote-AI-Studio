import type { Recording, Segment, Summary, Transcript } from "../../types";
import {
  db,
  mediaBlob,
  newRecording,
  ensureSpace,
} from "../../core/storage/db";
import { Zip, ZipPassThrough, strToU8, unzipSync, strFromU8 } from "fflate";
import { decodeAudio } from "../../core/ai/client";

interface SaveWindow extends Window {
  showSaveFilePicker?: (options: {
    suggestedName: string;
  }) => Promise<{ createWritable: () => Promise<WritableStream<Uint8Array>> }>;
}
export async function saveBlob(blob: Blob, name: string) {
  name =
    name
      .replace(/[<>:"/\\|?*]/g, "_")
      .split("")
      .filter((c) => c.charCodeAt(0) >= 32)
      .join("")
      .slice(0, 180) || "export";
  const picker = (window as SaveWindow).showSaveFilePicker;
  if (picker) {
    try {
      const file = await picker.call(window, { suggestedName: name });
      const writable = await file.createWritable();
      await blob.stream().pipeTo(writable);
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      throw error;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function escapeHTML(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
function timestamp(seconds: number, srt: boolean) {
  return new Date(Math.max(0, seconds) * 1000)
    .toISOString()
    .slice(11, 23)
    .replace(".", srt ? "," : ".");
}
export function subtitles(segments: Segment[], format: "srt" | "vtt") {
  return `${format === "vtt" ? "WEBVTT\n\n" : ""}${segments.map((s, i) => `${i + 1}\n${timestamp(s.start, format === "srt")} --> ${timestamp(Math.max(s.end, s.start + 0.1), format === "srt")}\n${s.text.replace(/-->/g, "→")}\n`).join("\n")}`;
}
export async function exportText(
  recording: Recording,
  transcript: Transcript | undefined,
  summary: Summary | undefined,
  format: string,
) {
  const plain =
    transcript?.segments
      .map((s) => `${s.speaker ? `${s.speaker}: ` : ""}${s.text}`)
      .join("\n") ?? recording.notes;
  const full = `${recording.title}\n\n${plain}${summary ? `\n\nAI VÝSTUP (zkontrolujte správnost)\n${summary.text}` : ""}`;
  let body = full;
  let mime = "text/plain;charset=utf-8";
  if (format === "json") {
    body = JSON.stringify({ recording, transcript, summary }, null, 2);
    mime = "application/json";
  }
  if (format === "md")
    body = `# ${recording.title}\n\n${plain}\n\n## AI výstup\n\n${summary?.text ?? ""}`;
  if (format === "srt" || format === "vtt")
    body = subtitles(transcript?.segments ?? [], format);
  if (format === "csv") {
    const quote = (value: string) =>
      `"${(/^[=+\-@\t\r]/.test(value) ? "'" : "") + value.replace(/"/g, '""')}"`;
    body =
      "\uFEFF" +
      [
        ["Úkol", "Odpovědná osoba", "Termín", "Priorita", "Stav", "Čas"],
        ...(summary?.tasks ?? []).map((t) => [
          t.text,
          t.owner,
          t.due,
          t.priority,
          t.status,
          String(t.time),
        ]),
      ]
        .map((row) => row.map(quote).join(","))
        .join("\r\n");
    mime = "text/csv;charset=utf-8";
  }
  if (format === "html" || format === "pdf") {
    body = `<!doctype html><html lang="cs"><meta charset="utf-8"><title>${escapeHTML(recording.title)}</title><style>body{font:16px system-ui;max-width:800px;margin:40px auto;white-space:pre-wrap}</style><body>${escapeHTML(full)}</body></html>`;
    mime = "text/html;charset=utf-8";
  }
  if (format === "pdf") {
    const frame = document.createElement("iframe");
    frame.style.display = "none";
    frame.title = "Tisk dokumentu";
    document.body.append(frame);
    const url = URL.createObjectURL(new Blob([body], { type: mime }));
    frame.onload = () => {
      frame.contentWindow?.print();
      setTimeout(() => {
        frame.remove();
        URL.revokeObjectURL(url);
      }, 60000);
    };
    frame.src = url;
    return;
  }
  if (format === "docx") {
    const { Document, Packer, Paragraph } = await import("docx");
    await saveBlob(
      await Packer.toBlob(
        new Document({
          sections: [
            { children: full.split("\n").map((text) => new Paragraph(text)) },
          ],
        }),
      ),
      `${recording.title}.docx`,
    );
    return;
  }
  await saveBlob(
    new Blob([body], { type: mime }),
    `${recording.title}.${format}`,
  );
}
export async function exportMedia(recording: Recording, track = "mix") {
  const blob = await mediaBlob(recording.id, track);
  if (!blob.size) throw new Error("Tato položka nemá média.");
  const ext = blob.type.includes("mp4")
    ? "mp4"
    : blob.type.includes("ogg")
      ? "ogg"
      : blob.type.includes("wav")
        ? "wav"
        : blob.type.includes("mpeg")
          ? "mp3"
          : blob.type.includes("webm")
            ? "webm"
            : "bin";
  await saveBlob(
    blob,
    `${recording.title}${track === "mix" ? "" : `-${track}`}.${ext}`,
  );
}
export async function exportWav(recording: Recording) {
  const samples = await decodeAudio(await mediaBlob(recording.id));
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset: number, text: string) =>
    [...text].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
  write(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, "WAVE");
  write(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, 16000, true);
  view.setUint32(28, 32000, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i++)
    view.setInt16(
      44 + i * 2,
      Math.max(-1, Math.min(1, samples[i])) * 32767,
      true,
    );
  await saveBlob(
    new Blob([buffer], { type: "audio/wav" }),
    `${recording.title}-16kHz.wav`,
  );
}
interface BackupManifest {
  format: "voicenote-backup";
  version: 1;
  recordings: Recording[];
  transcripts: Transcript[];
  summaries: Summary[];
  projects: { id: string; title: string; createdAt: number }[];
  chunks: {
    recordingId: string;
    track: string;
    sequence: number;
    path: string;
    mime: string;
  }[];
}
export async function backup(projectId?: string) {
  const picker = (window as SaveWindow).showSaveFilePicker;
  let writer: WritableStreamDefaultWriter<Uint8Array> | undefined;
  const recordings = projectId
    ? await db.recordings.where("projectId").equals(projectId).toArray()
    : await db.recordings.toArray();
  if (recordings.some((r) => r.status === "recording" || r.status === "paused"))
    throw new Error("Nejdříve bezpečně ukončete aktivní nahrávání.");
  if (
    !picker &&
    recordings.reduce((n, r) => n + r.bytes, 0) > 512 * 1024 * 1024
  )
    throw new Error(
      "Záloha nad 512 MB vyžaduje desktopový Chrome / Edge s File System Access API.",
    );
  const ids = new Set(recordings.map((r) => r.id));
  const manifest: BackupManifest = {
    format: "voicenote-backup",
    version: 1,
    recordings,
    transcripts: (await db.transcripts.toArray()).filter((t) =>
      ids.has(t.recordingId),
    ),
    summaries: (await db.summaries.toArray()).filter((s) =>
      ids.has(s.recordingId),
    ),
    projects: (await db.projects.toArray()).filter(
      (p) => !projectId || p.id === projectId,
    ),
    chunks: [],
  };
  if (picker) {
    const handle = await picker.call(window, {
      suggestedName: "voicenote-backup.zip",
    });
    writer = (await handle.createWritable()).getWriter();
  }
  const buffers: Uint8Array<ArrayBuffer>[] = [];
  let writes = Promise.resolve();
  let failure: Error | undefined;
  const zip = new Zip((error, data) => {
    if (error) {
      failure = error;
      return;
    }
    if (writer)
      writes = writes
        .then(() => writer!.write(data))
        .catch((e) => {
          failure = e;
        });
    else buffers.push(new Uint8Array(data));
  });
  try {
    for (const recording of recordings) {
      const keys = await db.chunks
        .where("recordingId")
        .equals(recording.id)
        .primaryKeys();
      for (const key of keys) {
        const chunk = await db.chunks.get(key);
        if (!chunk) continue;
        const path = `media/${manifest.chunks.length}.bin`;
        manifest.chunks.push({
          recordingId: chunk.recordingId,
          track: chunk.track,
          sequence: chunk.sequence,
          path,
          mime: chunk.data.type,
        });
        const entry = new ZipPassThrough(path);
        zip.add(entry);
        entry.push(new Uint8Array(await chunk.data.arrayBuffer()), true);
        await writes;
        if (failure) throw failure;
      }
    }
    const entry = new ZipPassThrough("manifest.json");
    zip.add(entry);
    entry.push(strToU8(JSON.stringify(manifest)), true);
    zip.end();
    await writes;
    if (failure) throw failure;
    if (writer) await writer.close();
    else
      await saveBlob(
        new Blob(buffers, { type: "application/zip" }),
        "voicenote-backup.zip",
      );
  } catch (error) {
    zip.terminate();
    await writer?.abort();
    throw error;
  }
}
function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}
function str(value: unknown, max = 1000000) {
  if (typeof value !== "string" || value.length > max)
    throw new Error("Neplatný text v záloze.");
  return value;
}
function num(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0)
    throw new Error("Neplatné číslo v záloze.");
  return value;
}
function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.length > 100000 || !value.every(object))
    throw new Error("Neplatná struktura zálohy.");
  return value;
}
export async function restoreBackup(file: File) {
  if (file.size > 128 * 1024 * 1024)
    throw new Error(
      "Obnova ZIP je zatím omezena na 128 MB (rozbalená data nejvýše 512 MB). Originální zálohu zachovejte.",
    );
  let total = 0;
  const files = unzipSync(new Uint8Array(await file.arrayBuffer()), {
    filter: (info) => {
      total += info.originalSize;
      if (total > 512 * 1024 * 1024 || info.originalSize > 128 * 1024 * 1024)
        throw new Error("Záloha překračuje limit rozbalených dat.");
      return true;
    },
  });
  if (!files["manifest.json"] || files["manifest.json"].length > 16000000)
    throw new Error("Chybí nebo je příliš velký manifest zálohy.");
  const data: unknown = JSON.parse(strFromU8(files["manifest.json"]));
  if (!object(data) || data.format !== "voicenote-backup" || data.version !== 1)
    throw new Error("Nepodporovaná záloha.");
  const ids = new Map<string, string>();
  const projectIds = new Map<string, string>();
  const projects = rows(data.projects).map((p) => {
    const id = crypto.randomUUID();
    projectIds.set(str(p.id, 200), id);
    return { id, title: str(p.title, 500), createdAt: num(p.createdAt) };
  });
  const recordings = rows(data.recordings).map((r) => {
    const oldId = str(r.id, 200);
    if (ids.has(oldId)) throw new Error("Duplicitní ID v záloze.");
    const kind = r.kind;
    if (
      kind !== "voice" &&
      kind !== "meeting" &&
      kind !== "screen" &&
      kind !== "import" &&
      kind !== "note"
    )
      throw new Error("Neplatný typ položky v záloze.");
    const status: Recording["status"] =
      r.status === "interrupted" ? "interrupted" : "saved";
    const fresh = newRecording(str(r.title, 500), kind, str(r.mime, 200));
    ids.set(oldId, fresh.id);
    return {
      ...fresh,
      createdAt: num(r.createdAt),
      duration: num(r.duration),
      bytes: num(r.bytes),
      notes: str(r.notes),
      tags: Array.isArray(r.tags) ? r.tags.map((t) => str(t, 200)) : [],
      favorite: r.favorite === true,
      archived: r.archived === true,
      status,
      captureSettings:
        typeof r.captureSettings === "string"
          ? str(r.captureSettings)
          : undefined,
      folder: typeof r.folder === "string" ? str(r.folder, 500) : "",
      projectId:
        typeof r.projectId === "string"
          ? projectIds.get(r.projectId)
          : undefined,
      bookmarks: rows(r.bookmarks).map((b) => ({
        id: crypto.randomUUID(),
        time: num(b.time),
        text: str(b.text, 10000),
      })),
    };
  });
  const remap = (id: unknown) => {
    const mapped = ids.get(str(id, 200));
    if (!mapped) throw new Error("Neplatný odkaz na nahrávku.");
    return mapped;
  };
  const transcripts = rows(data.transcripts).map((t) => ({
    recordingId: remap(t.recordingId),
    language: str(t.language, 100),
    model: str(t.model, 200),
    completedSamples: num(t.completedSamples),
    updatedAt: num(t.updatedAt),
    segments: rows(t.segments).map((s) => ({
      id: crypto.randomUUID(),
      start: num(s.start),
      end: num(s.end),
      text: str(s.text),
      speaker: typeof s.speaker === "string" ? str(s.speaker, 200) : "",
    })),
  }));
  const summaries = rows(data.summaries).map((s) => ({
    recordingId: remap(s.recordingId),
    text: str(s.text),
    model: str(s.model, 200),
    updatedAt: num(s.updatedAt),
    tasks: rows(s.tasks).map((t) => ({
      id: crypto.randomUUID(),
      text: str(t.text),
      owner: str(t.owner, 500),
      due: str(t.due, 500),
      priority: str(t.priority, 100),
      status: str(t.status, 100),
      time: num(t.time),
    })),
  }));
  const chunkPaths = new Set<string>();
  const chunks = rows(data.chunks).map((c) => {
    const path = str(c.path, 200);
    if (chunkPaths.has(path))
      throw new Error("Duplicitní mediální blok v záloze.");
    chunkPaths.add(path);
    if (!/^media\/\d+\.bin$/.test(path) || !files[path])
      throw new Error("V záloze chybí mediální blok.");
    return {
      recordingId: remap(c.recordingId),
      track: str(c.track, 200),
      sequence: num(c.sequence),
      data: new Blob([new Uint8Array(files[path])], { type: str(c.mime, 200) }),
    };
  });
  const mediaSizes = new Map<string, number>();
  for (const chunk of chunks)
    mediaSizes.set(
      chunk.recordingId,
      (mediaSizes.get(chunk.recordingId) ?? 0) + chunk.data.size,
    );
  for (const recording of recordings)
    if (recording.bytes !== (mediaSizes.get(recording.id) ?? 0))
      throw new Error("Velikost médií neodpovídá manifestu zálohy.");
  await ensureSpace(
    [...mediaSizes.values()].reduce((a, b) => a + b, 0) +
      files["manifest.json"].length * 2 +
      1024 * 1024,
  );
  await db.transaction(
    "rw",
    [db.recordings, db.chunks, db.transcripts, db.summaries, db.projects],
    async () => {
      await db.projects.bulkAdd(projects);
      await db.recordings.bulkAdd(recordings);
      await db.chunks.bulkAdd(chunks);
      await db.transcripts.bulkAdd(transcripts);
      await db.summaries.bulkAdd(summaries);
    },
  );
}
