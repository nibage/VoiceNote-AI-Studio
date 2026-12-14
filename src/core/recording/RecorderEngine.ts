import { chooseMime } from "../capabilities";
import { db, ensureSpace, newRecording } from "../storage/db";
import type { Recording, RecordingMode } from "../../types";
import { errorMessage } from "../../utils/format";

export interface CaptureOptions {
  mode: RecordingMode;
  microphone: boolean;
  microphoneId: string;
  camera: boolean;
  cameraOnly: boolean;
  separate: boolean;
  height: number;
  fps: number;
  bitrate: number;
  cameraSize: number;
  cameraPosition: "left" | "right";
}
export interface AudioSource {
  name: string;
  gain: GainNode;
  analyser: AnalyserNode;
  stream: MediaStream;
}
export class RecorderEngine {
  sources: AudioSource[] = [];
  stream?: MediaStream;
  analyser?: AnalyserNode;
  recording?: Recording;
  private context?: AudioContext;
  private inputs: MediaStream[] = [];
  private recorders: MediaRecorder[] = [];
  private videos: HTMLVideoElement[] = [];
  private animation = 0;
  private queue: Promise<void> = Promise.resolve();
  private startedAt = 0;
  private elapsed = 0;
  private paused = false;
  private stopping = false;
  private stopPromise?: Promise<Recording | undefined>;
  private failed?: string;
  private pendingBytes = 0;
  onError: (message: string) => void = () => {};
  onEnded: (recording?: Recording) => void = () => {};
  onWarning: (message: string) => void = () => {};
  get duration() {
    return (
      this.elapsed +
      (this.startedAt && !this.paused
        ? (performance.now() - this.startedAt) / 1000
        : 0)
    );
  }
  async prepare(options: CaptureOptions) {
    try {
      if (
        !navigator.mediaDevices?.getUserMedia ||
        typeof MediaRecorder === "undefined"
      ) {
        throw new Error(
          "Nahrávání vyžaduje podporovaný prohlížeč a HTTPS nebo localhost. Zkontrolujte dostupnost MediaDevices a MediaRecorder.",
        );
      }
      let display: MediaStream | undefined;
      if (options.mode !== "voice" && !options.cameraOnly) {
        if (!navigator.mediaDevices?.getDisplayMedia)
          throw new Error(
            "Tento prohlížeč neposkytuje sdílení obrazovky. Použijte desktopový Chrome nebo Edge.",
          );
        display = await navigator.mediaDevices.getDisplayMedia({
          video: {
            height: { ideal: options.height },
            frameRate: { ideal: options.fps },
          },
          audio: true,
        });
        this.inputs.push(display);
        if (options.mode === "meeting" && display.getAudioTracks().length === 0)
          throw new Error(
            "Zdroj neposkytl žádnou zvukovou stopu. Vyberte záložku meetingu a zapněte „Sdílet zvuk záložky“.",
          );
        if (options.mode === "screen" && !display.getAudioTracks().length)
          this.onWarning(
            "Sdílený zdroj neposkytuje zvuk. Video lze nahrát, zvuk obrazovky se nezaznamená.",
          );
      }
      let mic: MediaStream | undefined;
      if (options.microphone || options.mode === "voice") {
        mic = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: options.microphoneId
              ? { exact: options.microphoneId }
              : undefined,
            echoCancellation: true,
          },
          video: false,
        });
        this.inputs.push(mic);
      }
      let camera: MediaStream | undefined;
      if (options.mode === "screen" && (options.camera || options.cameraOnly)) {
        camera = await navigator.mediaDevices.getUserMedia({
          video: {
            height: { ideal: options.height },
            frameRate: { ideal: options.fps },
          },
          audio: false,
        });
        this.inputs.push(camera);
      }
      if (
        this.inputs.some((input) =>
          input.getTracks().some((track) => track.readyState !== "live"),
        )
      )
        throw new Error(
          "Zdroj byl ukončen během přípravy. Připravte sdílení nebo mikrofon znovu.",
        );
      this.context = new AudioContext();
      await this.context.resume();
      const mix = this.context.createMediaStreamDestination();
      for (const [name, source] of [
        ["Meeting / obrazovka", display],
        ["Mikrofon", mic],
      ] as const) {
        if (!source?.getAudioTracks().length) continue;
        const input = this.context.createMediaStreamSource(
          new MediaStream(source.getAudioTracks()),
        );
        const gain = this.context.createGain();
        const analyser = this.context.createAnalyser();
        analyser.fftSize = 256;
        input.connect(gain);
        gain.connect(analyser);
        analyser.connect(mix);
        const isolated = this.context.createMediaStreamDestination();
        gain.connect(isolated);
        this.sources.push({ name, gain, analyser, stream: isolated.stream });
      }
      this.analyser = this.context.createAnalyser();
      this.analyser.fftSize = 2048;
      if (this.sources.length)
        this.context.createMediaStreamSource(mix.stream).connect(this.analyser);
      const videoTracks: MediaStreamTrack[] = [];
      if (options.mode === "screen") {
        if (display && camera)
          videoTracks.push(...(await this.compose(display, camera, options)));
        else videoTracks.push(...((display ?? camera)?.getVideoTracks() ?? []));
        if (!videoTracks.length) throw new Error("Nebyla získána video stopa.");
      }
      this.stream = new MediaStream([
        ...videoTracks,
        ...(this.sources.length ? mix.stream.getAudioTracks() : []),
      ]);
      if (!this.stream.getTracks().length)
        throw new Error("Nebyla získána žádná funkční stopa.");
      for (const input of this.inputs)
        for (const track of input.getTracks())
          track.addEventListener(
            "ended",
            () => {
              if (this.stopping) return;
              this.onWarning(
                `Zdroj ${track.label || track.kind} byl odpojen. Záznam se bezpečně ukončuje.`,
              );
              if (this.recording) void this.stop();
              else {
                this.cleanup();
                this.onEnded();
              }
            },
            { once: true },
          );
      return this.stream;
    } catch (error) {
      this.cleanup();
      throw error;
    }
  }
  private async compose(
    display: MediaStream,
    camera: MediaStream,
    options: CaptureOptions,
  ) {
    const makeVideo = async (stream: MediaStream) => {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      this.videos.push(video);
      await video.play();
      return video;
    };
    const screen = await makeVideo(display);
    const webcam = await makeVideo(camera);
    const canvas = document.createElement("canvas");
    canvas.height = Math.min(
      options.height,
      screen.videoHeight || options.height,
    );
    canvas.width = Math.round(
      canvas.height * (screen.videoWidth / screen.videoHeight || 16 / 9),
    );
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas kompozice není dostupná.");
    const draw = () => {
      context.drawImage(screen, 0, 0, canvas.width, canvas.height);
      const width = canvas.width * options.cameraSize;
      const height = (width * webcam.videoHeight) / webcam.videoWidth;
      context.drawImage(
        webcam,
        options.cameraPosition === "right" ? canvas.width - width - 24 : 24,
        canvas.height - height - 24,
        width,
        height,
      );
      this.animation = requestAnimationFrame(draw);
    };
    draw();
    return canvas.captureStream(options.fps).getVideoTracks();
  }
  async start(title: string, options: CaptureOptions) {
    if (!this.stream) throw new Error("Nejdříve připravte zdroje.");
    if (
      this.stopping ||
      this.inputs.some((input) =>
        input.getTracks().some((track) => track.readyState !== "live"),
      )
    )
      throw new Error("Zdroj už není aktivní. Připravte zdroje znovu.");
    await ensureSpace();
    const mime = chooseMime(options.mode === "screen");
    const recorder = new MediaRecorder(this.stream, {
      ...(mime ? { mimeType: mime } : {}),
      videoBitsPerSecond: options.bitrate,
      audioBitsPerSecond: 128000,
    });
    this.recording = newRecording(
      title || "Nová nahrávka",
      options.mode,
      recorder.mimeType,
    );
    this.recording.status = "recording";
    this.recording.captureSettings = JSON.stringify({
      output: this.stream
        .getTracks()
        .map((t) => ({ kind: t.kind, settings: t.getSettings() })),
      sources: this.sources.map((source, index) => ({
        track: `source-${index}`,
        name: source.name,
      })),
    });
    await db.recordings.add(this.recording);
    this.attach(recorder, "mix");
    if (options.separate)
      for (const [index, source] of this.sources.entries()) {
        const audio = new MediaRecorder(source.stream, {
          mimeType: chooseMime(false),
        });
        this.attach(audio, `source-${index}`);
      }
    this.startedAt = performance.now();
    try {
      for (const r of this.recorders) r.start(2000);
    } catch (error) {
      await this.stop();
      throw error;
    }
    return this.recording;
  }
  private attach(recorder: MediaRecorder, track: string) {
    let sequence = 0;
    this.recorders.push(recorder);
    recorder.ondataavailable = (event) => {
      if (!event.data.size || !this.recording) return;
      const recording = this.recording;
      const seq = sequence++;
      const duration = this.duration;
      this.pendingBytes += event.data.size;
      if (this.pendingBytes > 64 * 1024 * 1024 && !this.stopping) {
        this.failed =
          "Úložiště nestíhá zapisovat. Záznam se ukončuje, aby fronta nezaplnila paměť.";
        this.onError(this.failed);
        void this.stop();
      }
      this.queue = this.queue
        .then(async () => {
          await ensureSpace(event.data.size + 1024 * 1024);
          const nextBytes = recording.bytes + event.data.size;
          await db.transaction("rw", [db.chunks, db.recordings], async () => {
            await db.chunks.add({
              recordingId: recording.id,
              track,
              sequence: seq,
              data: event.data,
            });
            await db.recordings.update(recording.id, {
              bytes: nextBytes,
              duration,
              updatedAt: Date.now(),
            });
          });
          recording.bytes = nextBytes;
        })
        .catch((error) => {
          this.failed = errorMessage(error);
          this.onError(
            `Ukládání selhalo: ${this.failed}. Zachované bloky najdete v knihovně.`,
          );
          void this.stop();
        })
        .finally(() => {
          this.pendingBytes -= event.data.size;
        });
    };
    recorder.onerror = () => {
      this.failed = "Chyba MediaRecorder";
      this.onError(this.failed);
      void this.stop();
    };
  }
  async togglePause() {
    if (!this.recording || this.stopping) return;
    if (this.paused) {
      this.recorders.forEach((r) => {
        if (r.state === "paused") r.resume();
      });
      this.startedAt = performance.now();
    } else {
      this.elapsed = this.duration;
      this.recorders.forEach((r) => {
        if (r.state === "recording") r.pause();
      });
    }
    this.paused = !this.paused;
    await db.recordings.update(this.recording.id, {
      status: this.paused ? "paused" : "recording",
      duration: this.duration,
    });
  }
  stop() {
    this.stopPromise ??= this.finish();
    return this.stopPromise;
  }
  private async finish() {
    this.stopping = true;
    this.elapsed = this.duration;
    this.startedAt = 0;
    await Promise.all(
      this.recorders.map(
        (r) =>
          new Promise<void>((resolve) => {
            if (r.state === "inactive") return resolve();
            r.addEventListener("stop", () => resolve(), { once: true });
            r.stop();
          }),
      ),
    );
    await this.queue;
    this.cleanup();
    if (this.recording) {
      if (!this.recording.bytes)
        this.failed ??= "Nebyly uloženy žádné mediální bloky.";
      this.recording.duration = this.elapsed;
      this.recording.status = this.failed ? "interrupted" : "saved";
      await db.recordings.update(this.recording.id, {
        status: this.recording.status,
        duration: this.elapsed,
        updatedAt: Date.now(),
      });
    }
    this.onEnded(this.recording);
    return this.recording;
  }
  cleanup() {
    this.stopping = true;
    cancelAnimationFrame(this.animation);
    this.videos.forEach((v) => {
      v.pause();
      v.srcObject = null;
    });
    this.inputs.forEach((s) => s.getTracks().forEach((t) => t.stop()));
    this.stream?.getTracks().forEach((t) => t.stop());
    this.sources.forEach((source) =>
      source.stream.getTracks().forEach((track) => track.stop()),
    );
    if (this.context && this.context.state !== "closed")
      void this.context
        .close()
        .catch((error) => this.onWarning(errorMessage(error)));
    this.context = undefined;
    this.analyser = undefined;
    this.stream = undefined;
    this.inputs = [];
    this.videos = [];
    this.recorders = [];
    this.sources = [];
  }
}
