import { useEffect, useRef, useState } from "react";
import {
  Mic,
  Monitor,
  Users,
  Pause,
  Square,
  Play,
  BookmarkPlus,
  ShieldCheck,
  Settings2,
  X,
} from "lucide-react";
import {
  RecorderEngine,
  type CaptureOptions,
} from "../../core/recording/RecorderEngine";
import { Signal } from "../../components/shared/Signal";
import { time, errorMessage, size } from "../../utils/format";
import { db } from "../../core/storage/db";
import type { RecordingMode } from "../../types";

export default function Recorder({
  initialMode = "voice",
  notify,
  onSaved,
  onBusy,
}: {
  initialMode?: RecordingMode;
  notify: (s: string) => void;
  onSaved: (id: string) => void;
  onBusy: (busy: boolean) => void;
}) {
  const [mode, setMode] = useState(initialMode);
  const [title, setTitle] = useState("");
  const [status, setStatus] = useState<
    "idle" | "preparing" | "ready" | "recording" | "paused" | "saving"
  >("idle");
  const [seconds, setSeconds] = useState(0);
  const [stream, setStream] = useState<MediaStream>();
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [advanced, setAdvanced] = useState(false);
  const [note, setNote] = useState("");
  const [options, setOptions] = useState<Omit<CaptureOptions, "mode">>({
    microphone: true,
    microphoneId: "",
    camera: false,
    cameraOnly: false,
    separate: false,
    height: 1080,
    fps: 30,
    bitrate: 6000000,
    cameraSize: 0.22,
    cameraPosition: "right",
  });
  const engine = useRef<RecorderEngine | undefined>(undefined);
  const preview = useRef<HTMLVideoElement>(null);
  const active = status !== "idle";
  useEffect(() => {
    const timer = setInterval(
      () => setSeconds(engine.current?.duration ?? 0),
      200,
    );
    return () => {
      clearInterval(timer);
      const current = engine.current;
      if (current?.recording) void current.stop();
      else current?.cleanup();
    };
  }, []);
  useEffect(() => {
    if (preview.current) preview.current.srcObject = stream ?? null;
  }, [stream]);
  useEffect(() => {
    onBusy(active);
    return () => onBusy(false);
  }, [active, onBusy]);
  async function prepare() {
    const current = new RecorderEngine();
    engine.current = current;
    current.onError = notify;
    current.onWarning = notify;
    current.onEnded = (recording) => {
      setStatus("idle");
      setStream(undefined);
      if (recording) {
        notify(
          recording.status === "interrupted"
            ? "Záznam byl přerušen. V knihovně zkontrolujte, které části se podařilo uložit."
            : "Nahrávka je uložena v tomto zařízení.",
        );
        onSaved(recording.id);
      }
    };
    setStatus("preparing");
    try {
      const value = await current.prepare({ ...options, mode });
      setStream(value);
      setStatus("ready");
      setDevices(
        (await navigator.mediaDevices.enumerateDevices()).filter(
          (d) => d.kind === "audioinput",
        ),
      );
    } catch (error) {
      notify(errorMessage(error));
      setStatus("idle");
    }
  }
  async function start() {
    try {
      await engine.current?.start(title, { ...options, mode });
      setStatus("recording");
    } catch (error) {
      notify(errorMessage(error));
      if (engine.current?.recording) await engine.current.stop();
      else {
        engine.current?.cleanup();
        setStatus("idle");
        setStream(undefined);
      }
    }
  }
  async function stop() {
    setStatus("saving");
    try {
      await engine.current?.stop();
    } catch (error) {
      notify(errorMessage(error));
      setStatus("idle");
      setStream(undefined);
    }
  }
  async function bookmark() {
    const current = engine.current;
    if (!current?.recording) return;
    const bookmarks = [
      ...current.recording.bookmarks,
      {
        id: crypto.randomUUID(),
        time: current.duration,
        text: note || "Časová značka",
      },
    ];
    current.recording.bookmarks = bookmarks;
    await db.recordings.update(current.recording.id, { bookmarks });
    setNote("");
    notify("Časová značka uložena.");
  }
  const change = <K extends keyof typeof options>(
    key: K,
    value: (typeof options)[K],
  ) => setOptions((o) => ({ ...o, [key]: value }));
  return (
    <section className="recorder panel">
      <div className="section-heading">
        <div>
          <span className="eyebrow">VAŠE SOUKROMÉ STUDIO</span>
          <h2>Dejte myšlenkám prostor.</h2>
        </div>
        <button
          className="icon-button"
          aria-label="Pokročilá nastavení"
          onClick={() => setAdvanced(!advanced)}
        >
          <Settings2 size={18} />
        </button>
      </div>
      <div className="mode-tabs">
        {(
          [
            ["voice", Mic, "Diktování"],
            ["meeting", Users, "Meeting"],
            ["screen", Monitor, "Obrazovka"],
          ] as const
        ).map(([id, Icon, label]) => (
          <button
            key={id}
            className={mode === id ? "selected" : ""}
            disabled={active}
            onClick={() => setMode(id)}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}
      </div>
      <input
        className="recording-title"
        aria-label="Název nahrávky"
        placeholder={
          mode === "meeting" ? "Název meetingu…" : "Název nové nahrávky…"
        }
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      {mode === "meeting" && (
        <p className="notice">
          Vyberte záložku meetingu a zapněte sdílení zvuku. Před nahráváním
          informujte účastníky a respektujte jejich soukromí a příslušná
          pravidla.
        </p>
      )}
      {mode === "screen" && (
        <p className="muted small">
          Prohlížeč nabídne dostupné obrazovky, okna a záložky. Zvuk závisí na
          vybraném zdroji a systému.
        </p>
      )}
      {advanced && (
        <div className="settings-grid">
          <label>
            Mikrofon
            <select
              disabled={active}
              value={options.microphoneId}
              onChange={(e) => change("microphoneId", e.target.value)}
            >
              <option value="">Výchozí zařízení</option>
              {devices.map((d) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label}
                </option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              disabled={active || mode === "voice"}
              checked={options.microphone}
              onChange={(e) => change("microphone", e.target.checked)}
            />{" "}
            Vlastní mikrofon
          </label>
          <label>
            <input
              type="checkbox"
              disabled={active}
              checked={options.separate}
              onChange={(e) => change("separate", e.target.checked)}
            />{" "}
            Uložit i oddělené audio stopy
          </label>
          {mode === "screen" && (
            <>
              <label>
                <input
                  type="checkbox"
                  disabled={active}
                  checked={options.camera}
                  onChange={(e) => change("camera", e.target.checked)}
                />{" "}
                Webkamera v obraze
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={active}
                  checked={options.cameraOnly}
                  onChange={(e) => change("cameraOnly", e.target.checked)}
                />{" "}
                Pouze webkamera
              </label>
              <label>
                Cílová kvalita
                <select
                  disabled={active}
                  value={options.height}
                  onChange={(e) => change("height", Number(e.target.value))}
                >
                  {[720, 1080, 1440, 2160].map((v) => (
                    <option key={v} value={v}>
                      {v === 2160 ? "4K" : `${v}p`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Cílové FPS
                <select
                  disabled={active}
                  value={options.fps}
                  onChange={(e) => change("fps", Number(e.target.value))}
                >
                  {[15, 24, 30, 60].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
              <label>
                Datový tok
                <select
                  disabled={active}
                  value={options.bitrate}
                  onChange={(e) => change("bitrate", Number(e.target.value))}
                >
                  {[2000000, 6000000, 12000000, 24000000].map((v) => (
                    <option key={v} value={v}>
                      {v / 1000000} Mbps
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Velikost webkamery
                <input
                  type="range"
                  min="0.1"
                  max="0.5"
                  step="0.01"
                  disabled={active}
                  value={options.cameraSize}
                  onChange={(e) => change("cameraSize", Number(e.target.value))}
                />
              </label>
              <label>
                Pozice webkamery
                <select
                  disabled={active}
                  value={options.cameraPosition}
                  onChange={(e) =>
                    change("cameraPosition", e.target.value as "left" | "right")
                  }
                >
                  <option value="right">Vpravo dole</option>
                  <option value="left">Vlevo dole</option>
                </select>
              </label>
            </>
          )}
        </div>
      )}
      {stream?.getVideoTracks().length ? (
        <video
          ref={preview}
          className="capture-preview"
          autoPlay
          muted
          playsInline
        />
      ) : null}
      <div className="signal-wrap">
        <Signal analyser={engine.current?.analyser} />
        {status === "idle" && (
          <span>Připravte zdroje a zkontrolujte úroveň zvuku</span>
        )}
      </div>
      <div className="timer">{time(seconds)}</div>
      <div className="recording-state">
        <span className={status === "recording" ? "dot live" : "dot"} />
        {
          {
            idle: "Připraveno k nové nahrávce",
            preparing: "Čekám na oprávnění…",
            ready: "Náhled · záznam ještě neběží",
            recording: "Nahrávání · průběžně ukládáno",
            paused: "Pozastaveno",
            saving: "Dokončuji uložení…",
          }[status]
        }
      </div>
      <div className="audio-sources">
        {engine.current?.sources.map((source) => (
          <div className="source" key={source.name}>
            <Mic size={16} />
            <span>{source.name}</span>
            <Signal compact analyser={source.analyser} />
            <input
              aria-label={`Hlasitost ${source.name}`}
              type="range"
              min="0"
              max="2"
              step="0.01"
              defaultValue="1"
              onChange={(e) => {
                source.gain.gain.value = Number(e.target.value);
              }}
            />
            <button
              onClick={(e) => {
                const muted = source.gain.gain.value === 0;
                source.gain.gain.value = muted ? 1 : 0;
                e.currentTarget.textContent = muted ? "Ztlumit" : "Zapnout";
              }}
            >
              Ztlumit
            </button>
          </div>
        ))}
      </div>
      <div className="record-controls">
        {status === "idle" && (
          <button className="primary large" onClick={prepare}>
            <Mic size={19} /> Připravit zdroje
          </button>
        )}
        {status === "ready" && (
          <>
            <button className="primary large" onClick={start}>
              <span className="record-circle" /> Zahájit nahrávání
            </button>
            <button
              onClick={() => {
                engine.current?.cleanup();
                setStream(undefined);
                setStatus("idle");
              }}
            >
              <X size={17} /> Zrušit
            </button>
          </>
        )}
        {(status === "recording" || status === "paused") && (
          <>
            <button
              onClick={async () => {
                try {
                  await engine.current?.togglePause();
                  setStatus(status === "paused" ? "recording" : "paused");
                } catch (e) {
                  notify(errorMessage(e));
                }
              }}
            >
              {status === "paused" ? <Play size={18} /> : <Pause size={18} />}{" "}
              {status === "paused" ? "Pokračovat" : "Pauza"}
            </button>
            <button className="primary large" onClick={stop}>
              <Square size={17} /> Ukončit a uložit
            </button>
          </>
        )}
      </div>
      {(status === "recording" || status === "paused") && (
        <div className="inline">
          <input
            placeholder="Poznámka k tomuto okamžiku…"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
          <button onClick={bookmark}>
            <BookmarkPlus size={16} /> Značka
          </button>
        </div>
      )}
      {mode === "screen" && (
        <p className="muted small">
          Odhad {size((options.bitrate / 8) * seconds)} · skutečné parametry se
          uloží s nahrávkou. Kompozice na pozadí může mít nižší FPS.
        </p>
      )}
      <div className="privacy-line">
        <ShieldCheck size={14} /> Záznam zůstává ve vašem zařízení. Bez účtu.
        Bez cloudu.
      </div>
    </section>
  );
}
