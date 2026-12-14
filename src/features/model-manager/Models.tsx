import { useEffect, useState } from "react";
import { Download, Trash2, CheckCircle2, Cpu, XCircle } from "lucide-react";
import { models } from "../../core/ai/models";
import {
  cancelAI,
  downloadModel,
  modelAvailable,
  removeModel,
} from "../../core/ai/client";
import { errorMessage } from "../../utils/format";
export default function Models({ notify }: { notify: (s: string) => void }) {
  const [ready, setReady] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState("");
  const [backend, setBackend] = useState<"wasm" | "webgpu">("wasm");
  async function refresh() {
    setReady(
      (
        await Promise.all(
          models.map(async (m) => ((await modelAvailable(m.id)) ? m.id : "")),
        )
      ).filter(Boolean),
    );
  }
  useEffect(() => {
    void refresh();
  }, []);
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">AI POD VAŠÍ KONTROLOU</span>
          <h1>Lokální modely</h1>
          <p>
            Stahují se z Hugging Face. Zpracování pak běží přímo v zařízení.
            Runtime Transformers.js 4.3.2.
          </p>
        </div>
        <Cpu size={32} />
      </div>
      <div className="panel inline">
        <label>
          Výpočetní backend{" "}
          <select
            value={backend}
            onChange={(e) => setBackend(e.target.value as typeof backend)}
          >
            <option value="wasm">WASM · nejširší kompatibilita</option>
            <option value="webgpu" disabled={!("gpu" in navigator)}>
              WebGPU · experimentální, fallback WASM
            </option>
          </select>
        </label>
        <span className="muted small">
          Velikosti jsou odhady pro uvedenou kvantizaci. Bez automatického
          stahování.
        </span>
      </div>
      {busy && (
        <div className="notice inline">
          <span>{message || "Načítám model…"}</span>
          <button onClick={cancelAI}>
            <XCircle size={16} /> Zrušit a uvolnit paměť
          </button>
        </div>
      )}
      <div className="model-grid">
        {models.map((model) => (
          <article className="panel model-card" key={model.id}>
            <div className="inline between">
              <span className="badge">
                {model.purpose === "asr" ? "PŘEPIS ŘEČI" : "AI ASISTENT"}
              </span>
              {ready.includes(model.id) && (
                <CheckCircle2 className="success" size={20} />
              )}
            </div>
            <h2>{model.name}</h2>
            <p>
              {model.purpose === "asr"
                ? "Vícejazyčný přepis včetně češtiny a angličtiny."
                : "Experimentální generování textu. Kvalita češtiny a přesnost vyžadují lidskou kontrolu."}
            </p>
            <dl>
              <dt>Stažení</dt>
              <dd>{model.size}</dd>
              <dt>Paměť</dt>
              <dd>{model.memory}</dd>
              <dt>Licence</dt>
              <dd>{model.license}</dd>
              <dt>Verze</dt>
              <dd>Transformers.js 4.3.2 · {model.dtype} · upstream main</dd>
              <dt>Backend</dt>
              <dd>WASM / WebGPU podle kompatibility operátorů</dd>
              <dt>Stav</dt>
              <dd>
                {ready.includes(model.id)
                  ? "Cache ověřena · model načten při stažení"
                  : "Není ověřen pro offline použití"}
              </dd>
            </dl>
            <a
              href={`https://huggingface.co/${model.id}`}
              target="_blank"
              rel="noreferrer"
            >
              Zdroj a licence ↗
            </a>
            {errors[model.id] && (
              <p role="alert" className="warning small">
                {errors[model.id]}
              </p>
            )}
            {model.experimental && (
              <p className="warning small">
                Experimentální · vysoké nároky nebo omezená přesnost.
              </p>
            )}
            <div className="inline">
              <button
                className="primary"
                disabled={!!busy}
                onClick={async () => {
                  setBusy(model.id);
                  setErrors((previous) => ({ ...previous, [model.id]: "" }));
                  setMessage("Připravuji stažení…");
                  try {
                    await downloadModel(model.id, backend, (p) =>
                      setMessage(
                        p.message ??
                          `${p.file ?? p.status ?? "Stahování"} ${p.progress ? `${p.progress.toFixed(0)} %` : ""}`,
                      ),
                    );
                    await refresh();
                    notify("Model načten a soubory ověřeny v cache.");
                  } catch (e) {
                    const message = errorMessage(e);
                    setErrors((previous) => ({
                      ...previous,
                      [model.id]: message,
                    }));
                    notify(message);
                  } finally {
                    setBusy("");
                  }
                }}
              >
                <Download size={16} />
                {ready.includes(model.id)
                  ? "Ověřit / načíst"
                  : `Stáhnout ${model.size}`}
              </button>
              <button
                disabled={!!busy}
                aria-label={`Odstranit ${model.name}`}
                onClick={async () => {
                  try {
                    await removeModel(model.id);
                    await refresh();
                  } catch (e) {
                    notify(errorMessage(e));
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
