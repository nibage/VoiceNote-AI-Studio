import { useEffect, useRef, useState } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  ArrowLeft,
  Download,
  Sparkles,
  Plus,
  Copy,
  XCircle,
  Trash2,
} from "lucide-react";
import { db, mediaBlob } from "../../core/storage/db";
import { assist, cancelAI, transcribe } from "../../core/ai/client";
import { models } from "../../core/ai/models";
import { exportText, exportMedia, exportWav } from "../export/files";
import { errorMessage, time } from "../../utils/format";
import type { Segment, Task } from "../../types";

const tools = [
  [
    "meeting",
    "Vytvořit zápis z porady",
    "Vytvoř zápis v sekcích: 1. Executive Summary, 2. Hlavní témata, 3. Rozhodnutí, 4. Úkoly, 5. Odpovědné osoby, 6. Termíny, 7. Rizika, 8. Otevřené otázky, 9. Doporučené následné kroky. V každé sekci zachovej odkazy na čas.",
  ],
  [
    "brief",
    "Stručné shrnutí",
    "Stručně shrň obsah a uveď hlavní témata s časovými odkazy.",
  ],
  ["detail", "Detailní shrnutí", "Podrobně shrň obsah s časovými odkazy."],
  [
    "clean",
    "Vyčistit přepis",
    "Oprav gramatiku a stylistiku. Odstraň výplňová slova. Zachovej význam a jazyk přepisu.",
  ],
  ["title", "Navrhnout nadpis", "Navrhni stručný výstižný nadpis."],
  [
    "decisions",
    "Extrahovat rozhodnutí",
    "Vypiš pouze doložená rozhodnutí s časem, osoby a termíny. Chybějící údaje označ neurčeno.",
  ],
  [
    "tasks",
    "Extrahovat úkoly do tabulky",
    'Vrať pouze JSON pole úkolů, žádný další text. Formát: [{"text":"úkol","owner":"neurčeno","due":"neurčeno","priority":"běžná","status":"otevřeno","time":0}]. Čas time je v sekundách podle zdrojového časového odkazu. Nevymýšlej úkoly.',
  ],
  [
    "email",
    "Připravit e-mail",
    "Vytvoř návrh e-mailu ze zápisu. Nic neodesílej.",
  ],
  ["translate", "Přeložit do angličtiny", "Přelož text do angličtiny."],
  [
    "chat",
    "Otázka nad přepisem",
    "Odpověz na otázku pouze podle záznamu. Uveď časové odkazy. Když odpověď v záznamu není, řekni to.",
  ],
];
export default function Editor({
  id,
  back,
  notify,
}: {
  id: string;
  back: () => void;
  notify: (s: string) => void;
}) {
  const record = useLiveQuery(() => db.recordings.get(id), [id]);
  const transcript = useLiveQuery(() => db.transcripts.get(id), [id]);
  const summary = useLiveQuery(() => db.summaries.get(id), [id]);
  const projects = useLiveQuery(() => db.projects.toArray(), []);
  const tracks = useLiveQuery(
    async () => [
      ...new Set(
        (await db.chunks.where("recordingId").equals(id).toArray()).map(
          (c) => c.track,
        ),
      ),
    ],
    [id],
  );
  const [url, setUrl] = useState("");
  const player = useRef<HTMLMediaElement>(null);
  const [tab, setTab] = useState("transcript");
  const [model, setModel] = useState(models[0].id);
  const [language, setLanguage] = useState("czech");
  const [tool, setTool] = useState("meeting");
  const [question, setQuestion] = useState("");
  const [running, setRunning] = useState(false);
  const [jobError, setJobError] = useState("");
  const [progress, setProgress] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [exportFormat, setExportFormat] = useState("txt");
  const [draftTitle, setDraftTitle] = useState<string>();
  useEffect(() => {
    let disposed = false;
    let objectURL = "";
    void mediaBlob(id).then((blob) => {
      if (disposed || !blob.size) return;
      objectURL = URL.createObjectURL(blob);
      setUrl(objectURL);
    });
    return () => {
      disposed = true;
      if (objectURL) URL.revokeObjectURL(objectURL);
    };
  }, [id]);
  useEffect(() => {
    if (!running) return;
    const start = performance.now();
    const timer = setInterval(
      () => setElapsed((performance.now() - start) / 1000),
      500,
    );
    return () => clearInterval(timer);
  }, [running]);
  async function saveSegments(segments: Segment[]) {
    await db.transcripts.put({
      recordingId: id,
      segments,
      model: transcript?.model ?? "manual",
      language: transcript?.language ?? "czech",
      completedSamples: transcript?.completedSamples ?? 0,
      updatedAt: Date.now(),
    });
  }
  const seek = (seconds: number) => {
    if (player.current) player.current.currentTime = seconds;
  };
  async function run(kind: "asr" | "assistant") {
    setRunning(true);
    setJobError("");
    setProgress(0);
    setElapsed(0);
    try {
      if (kind === "asr") await transcribe(id, model, language, setProgress);
      else {
        const instruction = tools.find((t) => t[0] === tool)![2];
        const output = await assist(id, instruction, question, setProgress);
        setTab("summary");
        if (tool === "tasks") {
          try {
            const parsed: unknown = JSON.parse(
              output.slice(output.indexOf("["), output.lastIndexOf("]") + 1),
            );
            if (!Array.isArray(parsed)) throw new Error();
            const tasks: Task[] = parsed
              .filter(
                (v): v is Record<string, unknown> =>
                  typeof v === "object" &&
                  v !== null &&
                  typeof v.text === "string",
              )
              .map((v) => ({
                id: crypto.randomUUID(),
                text: String(v.text),
                owner: typeof v.owner === "string" ? v.owner : "neurčeno",
                due: typeof v.due === "string" ? v.due : "neurčeno",
                priority: typeof v.priority === "string" ? v.priority : "běžná",
                status: "otevřeno",
                time:
                  typeof v.time === "number" &&
                  Number.isFinite(v.time) &&
                  v.time >= 0
                    ? v.time
                    : 0,
              }));
            await db.summaries.update(id, {
              tasks: [...(summary?.tasks ?? []), ...tasks],
            });
            setTab("tasks");
          } catch {
            notify(
              "Model nevrátil platné úkoly. Text výstupu je zachován; tabulku můžete doplnit ručně.",
            );
          }
        }
      }
      notify("Lokální zpracování dokončeno. Zkontrolujte správnost výstupu.");
    } catch (e) {
      const message = errorMessage(e);
      setJobError(message);
      notify(message);
    } finally {
      setRunning(false);
    }
  }
  async function updateTask(
    taskId: string,
    key: keyof Task,
    value: string | number,
  ) {
    if (summary)
      await db.summaries.update(id, {
        tasks: summary.tasks.map((t) =>
          t.id === taskId ? { ...t, [key]: value } : t,
        ),
      });
  }
  if (!record) return <div className="skeleton" />;
  const segments = transcript?.segments ?? [];
  return (
    <>
      <button className="back" onClick={back}>
        <ArrowLeft size={16} /> Zpět do knihovny
      </button>
      <div className="editor-title">
        <input
          aria-label="Název položky"
          value={draftTitle ?? record.title}
          onChange={(e) => setDraftTitle(e.target.value)}
          onBlur={async () => {
            if (draftTitle !== undefined) {
              await db.recordings.update(id, {
                title: draftTitle || "Bez názvu",
                updatedAt: Date.now(),
              });
              setDraftTitle(undefined);
            }
          }}
        />
        <span className="badge">AUTOMATICKY UKLÁDÁNO</span>
      </div>
      <div className="editor-grid">
        <aside className="panel media-panel">
          <h3>Nahrávka</h3>
          {url ? (
            record.mime.startsWith("video") ? (
              <video
                ref={player as React.RefObject<HTMLVideoElement>}
                src={url}
                controls
                playsInline
              />
            ) : (
              <audio
                ref={player as React.RefObject<HTMLAudioElement>}
                src={url}
                controls
              />
            )
          ) : (
            <p className="muted">
              {record.kind === "note"
                ? "Textová poznámka bez médií."
                : "Hlavní mediální stopa není dostupná. Zkontrolujte zachované oddělené stopy nebo zálohu."}
            </p>
          )}
          <p className="muted small">
            {time(record.duration)} · {record.mime || "Text"}
            {record.status === "interrupted"
              ? " · Přerušený záznam. Přehratelnost závisí na zachovaných blocích."
              : ""}
          </p>
          <h4>Časové značky</h4>
          {record.bookmarks.map((b) => (
            <button
              className="bookmark"
              key={b.id}
              onClick={() => seek(b.time)}
            >
              <span>{time(b.time)}</span>
              {b.text}
            </button>
          ))}
          {!record.bookmarks.length && (
            <p className="muted small">Žádné časové značky.</p>
          )}
          <label>
            Složka
            <input
              value={record.folder}
              onChange={(e) =>
                db.recordings.update(id, { folder: e.target.value })
              }
            />
          </label>
          <label>
            Štítky (čárkou)
            <input
              value={record.tags.join(", ")}
              onChange={(e) =>
                db.recordings.update(id, {
                  tags: e.target.value.split(",").map((s) => s.trim()),
                })
              }
            />
          </label>
          <label>
            Projekt
            <select
              value={record.projectId ?? ""}
              onChange={(e) =>
                db.recordings.update(id, {
                  projectId: e.target.value || undefined,
                })
              }
            >
              <option value="">Bez projektu</option>
              {projects?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
          <details>
            <summary>Skutečné parametry záznamu</summary>
            <pre className="small">
              {record.captureSettings ?? "Import / textová poznámka"}
            </pre>
          </details>
          <hr />
          <label>
            Export
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value)}
            >
              {[
                "txt",
                "md",
                "json",
                "html",
                "csv",
                "pdf",
                "docx",
                "srt",
                "vtt",
              ].map((f) => (
                <option key={f}>{f}</option>
              ))}
            </select>
          </label>
          <button
            onClick={() =>
              exportText(record, transcript, summary, exportFormat).catch((e) =>
                notify(errorMessage(e)),
              )
            }
          >
            <Download size={16} /> Exportovat{" "}
            {exportFormat === "pdf"
              ? "(tisk do PDF)"
              : exportFormat.toUpperCase()}
          </button>
          {url && (
            <>
              <button
                onClick={() =>
                  exportMedia(record).catch((e) => notify(errorMessage(e)))
                }
              >
                Stáhnout originál
              </button>
              <button
                onClick={() =>
                  exportWav(record).catch((e) => notify(errorMessage(e)))
                }
              >
                Export WAV · mono 16 kHz
              </button>
            </>
          )}
          {tracks
            ?.filter((track) => track !== "mix")
            .map((track) => (
              <button
                key={track}
                onClick={() =>
                  exportMedia(record, track).catch((error) =>
                    notify(errorMessage(error)),
                  )
                }
              >
                Audio stopa {track}
              </button>
            ))}
        </aside>
        <section className="panel transcript-panel">
          <div className="editor-tabs">
            {[
              ["transcript", "Přepis"],
              ["summary", "AI zápis"],
              ["tasks", "Úkoly"],
              ["notes", "Poznámky"],
            ].map(([value, label]) => (
              <button
                key={value}
                className={tab === value ? "selected" : ""}
                onClick={() => setTab(value)}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "transcript" && (
            <>
              <div className="inline between">
                <span className="muted small">
                  {
                    segments
                      .map((s) => s.text)
                      .join(" ")
                      .trim()
                      .split(/\s+/)
                      .filter(Boolean).length
                  }{" "}
                  slov · {segments.reduce((n, s) => n + s.text.length, 0)} znaků
                </span>
                <button
                  className="icon-button"
                  aria-label="Kopírovat přepis"
                  onClick={() =>
                    navigator.clipboard
                      .writeText(segments.map((s) => s.text).join("\n"))
                      .then(() => notify("Přepis zkopírován."))
                      .catch((e) => notify(errorMessage(e)))
                  }
                >
                  <Copy size={16} />
                </button>
              </div>
              {!segments.length && (
                <div className="empty">
                  <h3>Každé slovo má své místo.</h3>
                  <p>Spusťte lokální AI přepis nebo přidejte vlastní text.</p>
                </div>
              )}
              {segments.map((s, index) => (
                <article className="transcript-segment" key={s.id}>
                  <div className="inline">
                    <button className="timestamp" onClick={() => seek(s.start)}>
                      {time(s.start)}
                    </button>
                    <input
                      className="speaker-input"
                      aria-label="Mluvčí"
                      placeholder="Mluvčí (ručně)"
                      value={s.speaker ?? ""}
                      onChange={(e) =>
                        saveSegments(
                          segments.map((v, i) =>
                            i === index ? { ...v, speaker: e.target.value } : v,
                          ),
                        )
                      }
                    />
                    <button
                      className="icon-button"
                      aria-label="Odstranit segment"
                      onClick={() =>
                        saveSegments(segments.filter((v) => v.id !== s.id))
                      }
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                  <textarea
                    aria-label={`Text segmentu ${index + 1}`}
                    value={s.text}
                    onChange={(e) =>
                      saveSegments(
                        segments.map((v, i) =>
                          i === index ? { ...v, text: e.target.value } : v,
                        ),
                      )
                    }
                  />
                </article>
              ))}
              <button
                onClick={() =>
                  saveSegments([
                    ...segments,
                    {
                      id: crypto.randomUUID(),
                      start: player.current?.currentTime ?? 0,
                      end: (player.current?.currentTime ?? 0) + 5,
                      text: "",
                    },
                  ])
                }
              >
                <Plus size={16} /> Přidat segment
              </button>
            </>
          )}
          {tab === "summary" && (
            <>
              <p className="notice">
                AI výstup · může obsahovat chyby. Původní přepis zůstává
                zachován. Zkontrolujte odpovědnosti, termíny i rozhodnutí.
              </p>
              {summary ? (
                <textarea
                  className="long-editor"
                  aria-label="AI zápis"
                  value={summary.text}
                  onChange={(e) =>
                    db.summaries.update(id, {
                      text: e.target.value,
                      updatedAt: Date.now(),
                    })
                  }
                />
              ) : (
                <div className="empty">
                  <Sparkles size={30} />
                  <h3>Zápis vytvoří váš lokální model.</h3>
                  <p>Vyberte nástroj v pravém panelu.</p>
                </div>
              )}
            </>
          )}
          {tab === "notes" && (
            <textarea
              className="long-editor"
              aria-label="Ruční poznámky"
              placeholder="Vaše poznámky…"
              value={record.notes}
              onChange={(e) =>
                db.recordings.update(id, {
                  notes: e.target.value,
                  updatedAt: Date.now(),
                })
              }
            />
          )}
          {tab === "tasks" && (
            <>
              <p className="muted small">
                Editovatelná tabulka. Neurčené údaje doplňte podle záznamu.
              </p>
              <div className="table-scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Úkol",
                        "Osoba",
                        "Termín",
                        "Priorita",
                        "Stav",
                        "Čas",
                        "",
                      ].map((t) => (
                        <th key={t}>{t}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {summary?.tasks.map((t) => (
                      <tr key={t.id}>
                        {(
                          [
                            "text",
                            "owner",
                            "due",
                            "priority",
                            "status",
                          ] as const
                        ).map((key) => (
                          <td key={key}>
                            <input
                              aria-label={key}
                              value={t[key]}
                              onChange={(e) =>
                                updateTask(t.id, key, e.target.value)
                              }
                            />
                          </td>
                        ))}
                        <td>
                          <input
                            type="number"
                            aria-label="Zdrojový čas v sekundách"
                            value={t.time}
                            min="0"
                            onChange={(e) =>
                              updateTask(t.id, "time", Number(e.target.value))
                            }
                          />
                          <button onClick={() => seek(t.time)}>
                            {time(t.time)}
                          </button>
                        </td>
                        <td>
                          <button
                            aria-label="Odstranit úkol"
                            onClick={() =>
                              db.summaries.update(id, {
                                tasks: summary.tasks.filter(
                                  (x) => x.id !== t.id,
                                ),
                              })
                            }
                          >
                            ×
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                onClick={() =>
                  db.summaries.put({
                    recordingId: id,
                    text: summary?.text ?? "",
                    model: summary?.model ?? "manual",
                    updatedAt: Date.now(),
                    tasks: [
                      ...(summary?.tasks ?? []),
                      {
                        id: crypto.randomUUID(),
                        text: "",
                        owner: "neurčeno",
                        due: "neurčeno",
                        priority: "běžná",
                        status: "otevřeno",
                        time: 0,
                      },
                    ],
                  })
                }
              >
                <Plus size={16} /> Přidat úkol
              </button>
            </>
          )}
        </section>
        <aside className="panel ai-tools">
          <span className="eyebrow">LOKÁLNÍ INTELIGENCE</span>
          <h3>
            <Sparkles size={18} /> AI nástroje
          </h3>
          <p className="muted small">
            Modely musí být předem stažené. Audio ani text se neodesílají.
          </p>
          <label>
            Model přepisu
            <select
              disabled={running}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            >
              {models
                .filter((m) => m.purpose === "asr")
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          </label>
          <label>
            Jazyk
            <select
              disabled={running}
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
            >
              <option value="czech">Čeština</option>
              <option value="english">English</option>
              <option value="auto">Automaticky</option>
            </select>
          </label>
          <button disabled={running || !url} onClick={() => run("asr")}>
            Přepsat / pokračovat
          </button>
          <p className="small muted">
            Uložené segmenty stejného modelu a jazyka se obnoví od posledního
            bloku. Živý AI přepis zatím není dostupný.
          </p>
          <hr />
          <label>
            Akce asistenta
            <select value={tool} onChange={(e) => setTool(e.target.value)}>
              {tools.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          {tool === "chat" && (
            <textarea
              aria-label="Otázka pro AI"
              placeholder="Na co se chcete zeptat?"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          )}
          <button
            className="primary"
            disabled={running || !segments.length}
            onClick={() => run("assistant")}
          >
            <Sparkles size={16} /> Zpracovat lokálně
          </button>
          <p className="warning small">
            Asistent je experimentální. Malý model má omezenou češtinu a může
            chybovat.
          </p>
          {jobError && (
            <p role="alert" className="warning small">
              {jobError}
            </p>
          )}
          {running && (
            <div className="job-progress">
              <progress value={progress} max="100" />
              <span>
                {progress} % · {time(elapsed)}
              </span>
              <button onClick={cancelAI}>
                <XCircle size={15} /> Zrušit úlohu
              </button>
            </div>
          )}
        </aside>
      </div>
    </>
  );
}
