import { useRef, useState } from "react";
import { UploadCloud, FileAudio, XCircle } from "lucide-react";
import { db, ensureSpace, newRecording } from "../../core/storage/db";
import { errorMessage, size } from "../../utils/format";

export async function importFile(file: File, cancelled: () => boolean) {
  if (!file.size) throw new Error("Soubor je prázdný.");
  if (!/\.(mp3|wav|m4a|ogg|flac|aac|webm|mp4|mov)$/i.test(file.name))
    throw new Error(
      "Nepodporovaná přípona. Použijte běžný audio nebo video soubor.",
    );
  await ensureSpace(file.size + 1024 * 1024);
  const url = URL.createObjectURL(file);
  const video = /\.(webm|mp4|mov)$/i.test(file.name);
  const media = document.createElement(video ? "video" : "audio");
  const known: Record<string, string> = {
    mp3: "audio/mpeg",
    wav: "audio/wav",
    m4a: "audio/mp4",
    ogg: "audio/ogg",
    flac: "audio/flac",
    aac: "audio/aac",
    webm: "video/webm",
    mp4: "video/mp4",
    mov: "video/quicktime",
  };
  const mime = known[file.name.split(".").at(-1)!.toLowerCase()];
  let duration = 0;
  try {
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Načtení metadat překročilo časový limit.")),
        15000,
      );
      media.onloadedmetadata = () => {
        clearTimeout(timer);
        duration = Number.isFinite(media.duration) ? media.duration : 0;
        resolve();
      };
      media.onerror = () => {
        clearTimeout(timer);
        reject(
          new Error(
            "Prohlížeč nedokáže tento soubor přehrát nebo je poškozený. Vyzkoušejte WAV, MP3, WebM či MP4 s podporovanými kodeky.",
          ),
        );
      };
      media.preload = "metadata";
      media.src = url;
    });
  } finally {
    media.removeAttribute("src");
    media.load();
    URL.revokeObjectURL(url);
  }
  if (cancelled()) throw new Error("Import zrušen.");
  const recording = newRecording(
    file.name.replace(/\.[^.]+$/, ""),
    "import",
    mime,
  );
  recording.duration = duration;
  recording.bytes = file.size;
  await db.recordings.add(recording);
  try {
    const chunkSize = 4 * 1024 * 1024;
    for (let offset = 0; offset < file.size; offset += chunkSize) {
      if (cancelled()) throw new Error("Import zrušen.");
      await db.chunks.add({
        recordingId: recording.id,
        track: "mix",
        sequence: offset / chunkSize,
        data: file.slice(offset, offset + chunkSize, mime),
      });
    }
    return recording;
  } catch (error) {
    await db.transaction("rw", [db.recordings, db.chunks], async () => {
      await db.chunks.where("recordingId").equals(recording.id).delete();
      await db.recordings.delete(recording.id);
    });
    throw error;
  }
}
export default function Import({
  notify,
  open,
}: {
  notify: (s: string) => void;
  open: (id: string) => void;
}) {
  const [queue, setQueue] = useState<{ name: string; state: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const cancelled = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  async function add(files: File[]) {
    if (busy) return;
    cancelled.current = false;
    setBusy(true);
    setQueue(
      files.map((f) => ({ name: f.name, state: `Čeká · ${size(f.size)}` })),
    );
    for (const [index, file] of files.entries()) {
      if (cancelled.current) {
        setQueue((q) =>
          q.map((item, i) =>
            i >= index ? { ...item, state: "Zrušeno" } : item,
          ),
        );
        break;
      }
      setQueue((q) =>
        q.map((item, i) =>
          i === index ? { ...item, state: "Ověřuji a ukládám…" } : item,
        ),
      );
      try {
        const r = await importFile(file, () => cancelled.current);
        setQueue((q) =>
          q.map((item, i) =>
            i === index ? { ...item, state: "Uloženo" } : item,
          ),
        );
        if (files.length === 1) open(r.id);
      } catch (e) {
        const message = errorMessage(e);
        setQueue((q) =>
          q.map((item, i) =>
            i === index ? { ...item, state: message } : item,
          ),
        );
        notify(message);
      }
    }
    setBusy(false);
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">VAŠE SOUBORY, NOVÉ MOŽNOSTI</span>
          <h1>Import médií</h1>
          <p>Zvuk i video. Bez odesílání souborů na server.</p>
        </div>
      </div>
      <div
        className="dropzone panel"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          void add([...e.dataTransfer.files]);
        }}
      >
        <UploadCloud size={44} />
        <h2>Přetáhněte sem své nahrávky</h2>
        <p>MP3, WAV, M4A, OGG, FLAC, AAC, WebM, MP4, MOV</p>
        <button
          className="primary"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          Vybrat soubory
        </button>
        <input
          hidden
          ref={input}
          type="file"
          multiple
          accept="audio/*,video/*,.mov,.flac,.m4a"
          onChange={(e) => {
            void add([...(e.target.files ?? [])]);
            e.target.value = "";
          }}
        />
        <p className="muted small">
          Každý soubor se ověří dekodérem prohlížeče. Dostupnost formátu závisí
          na skutečných kodecích.
        </p>
      </div>
      {busy && (
        <button
          onClick={() => {
            cancelled.current = true;
          }}
        >
          <XCircle size={16} /> Zrušit frontu
        </button>
      )}
      <div className="panel">
        {queue.length ? (
          queue.map((item, i) => (
            <div className="list-row" key={i}>
              <FileAudio size={20} />
              <strong>{item.name}</strong>
              <span>{item.state}</span>
            </div>
          ))
        ) : (
          <p className="muted">
            Fronta je prázdná. Importy se ukládají do knihovny.
          </p>
        )}
      </div>
    </>
  );
}
