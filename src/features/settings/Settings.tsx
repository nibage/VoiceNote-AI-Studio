import { useState } from "react";
import { Download, Upload, ShieldCheck, HardDrive } from "lucide-react";
import { backup, restoreBackup } from "../export/files";
import { errorMessage, size } from "../../utils/format";
import { cancelAI } from "../../core/ai/client";
import type { Language } from "../../i18n";
export default function Settings({
  notify,
  theme,
  setTheme,
  language,
  setLanguage,
  usage,
  capacity,
  install,
}: {
  notify: (s: string) => void;
  theme: string;
  setTheme: (s: string) => void;
  language: Language;
  setLanguage: (s: Language) => void;
  usage: number;
  capacity: number;
  install?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [persisted, setPersisted] = useState<boolean>();
  async function execute(task: () => Promise<unknown>) {
    setBusy(true);
    try {
      await task();
      notify("Hotovo.");
    } catch (e) {
      notify(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PŘIZPŮSOBTE SI STUDIO</span>
          <h1>Nastavení</h1>
          <p>Váš prostor, vaše data, vaše volby.</p>
        </div>
      </div>
      <div className="settings-columns">
        <section className="panel">
          <h2>Vzhled a jazyk</h2>
          <label>
            Režim
            <select value={theme} onChange={(e) => setTheme(e.target.value)}>
              <option value="dark">Tmavý</option>
              <option value="light">Světlý</option>
              <option value="system">Podle systému</option>
            </select>
          </label>
          <label>
            Jazyk navigace
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              <option value="cs">Čeština</option>
              <option value="en">English (partial)</option>
            </select>
          </label>
          <p className="muted small">
            Čeština je primární. Anglická navigace je první část připravené
            lokalizace; překlady pracovních modulů zbývají.
          </p>
          <h3>Instalace PWA</h3>
          {install ? (
            <button className="primary" onClick={install}>
              Nainstalovat aplikaci
            </button>
          ) : (
            <p className="muted small">
              Použijte instalaci v nabídce prohlížeče, pokud ji nabízí. V
              nainstalovaném režimu není nabídka znovu potřebná.
            </p>
          )}
          <h3>Klávesové zkratky</h3>
          <p className="muted small">
            Ctrl / ⌘ + K: hledání · Escape: zavřít detail
          </p>
        </section>
        <section className="panel">
          <h2>
            <ShieldCheck size={22} /> Soukromí a data
          </h2>
          <p>
            Nahrávky, přepisy a výstupy AI se ukládají do IndexedDB tohoto
            prohlížeče. Nejsou aplikačně šifrované.
          </p>
          <p>
            Bez účtu, reklam, telemetrie a automatického odesílání obsahu.
            Jediné externí požadavky aplikace jsou vámi zahájené stahování
            modelů z Hugging Face.
          </p>
          <p className="notice">
            Prohlížeč může lokální data odstranit. Anonymní režim je po zavření
            obvykle smaže. Zálohujte před změnou zařízení, adresy webu nebo
            vymazáním dat prohlížeče.
          </p>
          <h3>
            <HardDrive size={17} /> {size(usage)} /{" "}
            {capacity ? size(capacity) : "nezjištěná kvóta"}
          </h3>
          <button
            onClick={() =>
              execute(async () => {
                const result = await navigator.storage?.persist?.();
                setPersisted(result);
                notify(
                  result
                    ? "Persistentní úložiště povoleno."
                    : "Prohlížeč persistentní úložiště nepovolil. Zálohy jsou stále důležité.",
                );
              })
            }
          >
            {persisted
              ? "Persistentní úložiště povoleno"
              : "Požádat o persistentní úložiště"}
          </button>
          <hr />
          <div className="inline">
            <button
              disabled={busy}
              className="primary"
              onClick={() => execute(() => backup())}
            >
              <Download size={16} /> Kompletní záloha ZIP
            </button>
            <label className={`button ${busy ? "disabled" : ""}`}>
              <Upload size={16} /> Obnovit ze zálohy
              <input
                hidden
                disabled={busy}
                type="file"
                accept=".zip"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void execute(() => restoreBackup(file));
                  e.target.value = "";
                }}
              />
            </label>
          </div>
          <p className="muted small">
            Obnova přidá kopie položek, nic nepřepíše. Import ZIP do 128 MB;
            větší zálohy zatím vyžadují další vývoj obnovy. AI modely se
            nezálohují.
          </p>
          <button
            onClick={() => {
              cancelAI();
              notify(
                "AI worker uvolněn z paměti. Stažené modely zůstávají v cache.",
              );
            }}
          >
            Uvolnit AI z paměti
          </button>
        </section>
      </div>
    </>
  );
}
