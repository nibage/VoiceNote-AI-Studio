import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowUpRight,
  FileAudio,
  HardDrive,
  ShieldCheck,
  Cpu,
  Monitor,
  Mic,
  WifiOff,
  FolderOpen,
} from "lucide-react";
import { db } from "../../core/storage/db";
import { capabilities } from "../../core/capabilities";
import { size, time } from "../../utils/format";
import type { Page } from "../../types";
export function DashboardHeading() {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">YOUR VOICE. YOUR DATA. YOUR AI.</span>
        <h1>Prostor pro vaše myšlenky.</h1>
        <p>Zachyťte důležité. O zbytek se postará vaše lokální studio.</p>
      </div>
      <span className="privacy-badge">
        <ShieldCheck size={16} /> Soukromí na prvním místě
      </span>
    </div>
  );
}
export function DashboardSide({
  navigate,
  usage,
  capacity,
  modelCount,
}: {
  navigate: (p: Page) => void;
  usage: number;
  capacity: number;
  modelCount: number;
}) {
  const caps = capabilities();
  return (
    <div className="dashboard-side">
      <section className="panel">
        <div className="inline between">
          <span className="card-icon">
            <Cpu size={20} />
          </span>
          <span className="badge">ON DEVICE</span>
        </div>
        <h3>Vaše AI. Vaše pravidla.</h3>
        <p className="muted small">
          Přepis a analýza přímo v zařízení. Bez API klíčů a předplatného.
        </p>
        <div className="status-line">
          <span className={modelCount ? "dot green" : "dot"} />
          {modelCount
            ? `${modelCount} modelů s ověřenou cache`
            : "Žádný model není připraven"}
        </div>
        <button className="full" onClick={() => navigate("models")}>
          Spravovat modely <ArrowUpRight size={15} />
        </button>
      </section>
      <section className="panel">
        <div className="inline between">
          <h3>
            <HardDrive size={17} /> Lokální úložiště
          </h3>
          <button
            className="icon-button"
            aria-label="Nastavení dat"
            onClick={() => navigate("settings")}
          >
            <ArrowUpRight size={16} />
          </button>
        </div>
        <strong>
          {size(usage)}{" "}
          <small className="muted">
            {capacity ? `/ ${size(capacity)}` : "/ kvóta nezjištěna"}
          </small>
        </strong>
        <progress value={usage} max={capacity || 1} />
        <p className="muted small">
          Data jsou v tomto prohlížeči. Pravidelně je zálohujte.
        </p>
      </section>
      <section className="panel">
        <h3>Možnosti zařízení</h3>
        {[
          [Mic, "Mikrofon", caps.microphone],
          [Monitor, "Sdílení obrazovky", caps.screen],
          [Cpu, "WebGPU API", caps.webgpu],
          [WifiOff, "PWA podpora", caps.pwa],
        ].map(([Icon, label, available]) => {
          const Symbol = Icon as typeof Mic;
          return (
            <div className="capability" key={String(label)}>
              <span>
                <Symbol size={15} />
                {String(label)}
              </span>
              <span className={available ? "success" : "muted"}>
                {available ? "Dostupné" : "Nedostupné"}
              </span>
            </div>
          );
        })}
        <p className="muted small">
          Dostupnost API nezaručuje konkrétní kodek, oprávnění ani systémový
          zvuk.
        </p>
      </section>
    </div>
  );
}
export function Recent({
  open,
  navigate,
}: {
  open: (id: string) => void;
  navigate: (p: Page) => void;
}) {
  const recordings = useLiveQuery(
    () => db.recordings.orderBy("createdAt").reverse().limit(5).toArray(),
    [],
  );
  const transcripts = useLiveQuery(() => db.transcripts.toArray(), []);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const favorites = useLiveQuery(
    () =>
      db.recordings
        .filter((r) => r.favorite)
        .limit(4)
        .toArray(),
    [],
  );
  return (
    <>
      <section className="panel recent">
        <div className="inline between">
          <h3>Poslední nahrávky</h3>
          <button className="text-button" onClick={() => navigate("library")}>
            Celá knihovna <ArrowUpRight size={14} />
          </button>
        </div>
        {!recordings ? (
          <div className="skeleton" />
        ) : recordings.length ? (
          recordings.map((r) => (
            <button
              className="recent-row"
              key={r.id}
              onClick={() => open(r.id)}
            >
              <span className="file-icon">
                <FileAudio size={19} />
              </span>
              <span>
                <strong>{r.title}</strong>
                <small>
                  {new Date(r.createdAt).toLocaleDateString("cs-CZ")}
                </small>
              </span>
              <span className="muted small">{time(r.duration)}</span>
            </button>
          ))
        ) : (
          <div className="empty compact-empty">
            <FileAudio size={26} />
            <h4>První nahrávka začíná tady.</h4>
            <p>Zapněte mikrofon a zachyťte nápad.</p>
          </div>
        )}
      </section>
      <div className="mini-grid">
        <section className="panel">
          <h3>Poslední přepisy</h3>
          {transcripts
            ?.slice(-3)
            .reverse()
            .map((t) => (
              <button
                className="full"
                key={t.recordingId}
                onClick={() => open(t.recordingId)}
              >
                {t.segments[0]?.text.slice(0, 65) || "Prázdný přepis"}
                <ArrowUpRight size={14} />
              </button>
            ))}
          {!transcripts?.length && (
            <p className="muted small">
              Přepisy se objeví po lokálním zpracování.
            </p>
          )}
        </section>
        <section className="panel">
          <h3>Oblíbené a projekty</h3>
          {favorites?.map((r) => (
            <button className="full" key={r.id} onClick={() => open(r.id)}>
              ☆ {r.title}
            </button>
          ))}
          {projects?.slice(0, 3).map((p) => (
            <button
              className="full"
              key={p.id}
              onClick={() => navigate("projects")}
            >
              <FolderOpen size={14} />
              {p.title}
            </button>
          ))}
          {!favorites?.length && !projects?.length && (
            <p className="muted small">
              Označte oblíbené položky nebo založte projekt.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
