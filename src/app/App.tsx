import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useLiveQuery } from "dexie-react-hooks";
import {
  AudioLines,
  LayoutDashboard,
  Mic,
  Users,
  Monitor,
  Upload,
  FileText,
  Sparkles,
  LibraryBig,
  FolderOpen,
  Cpu,
  Settings as SettingsIcon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sun,
  Moon,
  ShieldCheck,
  WifiOff,
  X,
} from "lucide-react";
import { useRegisterSW } from "virtual:pwa-register/react";
import { db, quota, recoverInterrupted } from "../core/storage/db";
import { modelAvailable } from "../core/ai/client";
import { labels, type Language } from "../i18n";
import {
  DashboardHeading,
  DashboardSide,
  Recent,
} from "../features/dashboard/Dashboard";
import Recorder from "../features/recording/Recorder";
import type { Page } from "../types";
const Library = lazy(() => import("../features/library/Library"));
const Editor = lazy(() => import("../features/transcription/Editor"));
const Models = lazy(() => import("../features/model-manager/Models"));
const Import = lazy(() => import("../features/media-import/Import"));
const Projects = lazy(() => import("../features/projects/Projects"));
const Settings = lazy(() => import("../features/settings/Settings"));
const nav = [
  ["dashboard", LayoutDashboard],
  ["voice", Mic],
  ["meeting", Users],
  ["screen", Monitor],
  ["import", Upload],
  ["transcription", FileText],
  ["assistant", Sparkles],
  ["library", LibraryBig],
  ["projects", FolderOpen],
  ["models", Cpu],
  ["settings", SettingsIcon],
] as const;
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
}
export default function App() {
  const [page, setPage] = useState<Page>("dashboard");
  const [selected, setSelected] = useState("");
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [theme, setThemeState] = useState(
    localStorage.getItem("theme") ?? "dark",
  );
  const [language, setLanguageState] = useState<Language>(
    localStorage.getItem("language") === "en" ? "en" : "cs",
  );
  const [online, setOnline] = useState(navigator.onLine);
  const [space, setSpace] = useState({ usage: 0, quota: 0 });
  const [modelCount, setModelCount] = useState(0);
  const [installEvent, setInstallEvent] = useState<InstallEvent>();
  const [shellReady, setShellReady] = useState(false);
  const modelStates = useLiveQuery(() => db.models.toArray(), []);
  const {
    needRefresh: [needRefresh],
    offlineReady: [offlineReady],
    updateServiceWorker,
  } = useRegisterSW();
  const notify = useCallback((s: string) => setToast(s), []);
  const navigate = useCallback(
    (p: Page) => {
      if (busy) {
        notify("Nejdříve ukončete nahrávání nebo náhled.");
        return;
      }
      setSelected("");
      setPage(p);
      location.hash = p;
    },
    [busy, notify],
  );
  const recordingSaved = useCallback((id: string) => {
    setBusy(false);
    setSelected(id);
    setPage("library");
  }, []);
  const open = useCallback(
    (id: string) => {
      if (busy) {
        notify("Nejdříve ukončete nahrávání nebo náhled.");
        return;
      }
      setSelected(id);
      setPage("library");
    },
    [busy, notify],
  );
  useEffect(() => {
    void recoverInterrupted().catch((e) => notify(String(e)));
    const initial = location.hash.slice(1) as Page;
    if (nav.some((n) => n[0] === initial)) setPage(initial);
  }, [notify]);
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      document.documentElement.dataset.theme =
        theme === "system" ? (media.matches ? "dark" : "light") : theme;
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 8000);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    let disposed = false;
    const refresh = async () => {
      const value = await quota();
      if (!disposed) setSpace(value);
    };
    void refresh();
    const timer = setInterval(() => void refresh(), 10000);
    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    let disposed = false;
    void Promise.all((modelStates ?? []).map((m) => modelAvailable(m.id))).then(
      (values) => {
        if (!disposed) setModelCount(values.filter(Boolean).length);
      },
    );
    return () => {
      disposed = true;
    };
  }, [modelStates]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg?.active && navigator.serviceWorker.controller)
        setShellReady(true);
    });
  }, [offlineReady]);
  useEffect(() => {
    const onOnline = () => setOnline(navigator.onLine);
    const onInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallEvent);
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (busy) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    const keydown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "k") {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && !busy) setSelected("");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOnline);
    window.addEventListener("beforeinstallprompt", onInstall);
    window.addEventListener("beforeunload", beforeUnload);
    window.addEventListener("keydown", keydown);
    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOnline);
      window.removeEventListener("beforeinstallprompt", onInstall);
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("keydown", keydown);
    };
  }, [busy]);
  const setTheme = (s: string) => {
    localStorage.setItem("theme", s);
    setThemeState(s);
  };
  const setLanguage = (s: Language) => {
    localStorage.setItem("language", s);
    setLanguageState(s);
  };
  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <a className="skip-link" href="#main">
        Přejít na obsah
      </a>
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-symbol">
            <AudioLines size={25} />
          </span>
          {!collapsed && (
            <span>
              VoiceNote<small>AI STUDIO</small>
            </span>
          )}
        </div>
        <button
          className="collapse-button"
          aria-label="Sbalit navigaci"
          onClick={() => setCollapsed(!collapsed)}
        >
          {collapsed ? (
            <PanelLeftOpen size={17} />
          ) : (
            <PanelLeftClose size={17} />
          )}
        </button>
        <span className="nav-caption">PRACOVNÍ PROSTOR</span>
        <nav>
          {nav.map(([value, Icon], i) => (
            <button
              key={value}
              disabled={busy}
              className={`${page === value ? "active" : ""} ${i === 7 || i === 9 ? "nav-separated" : ""}`}
              onClick={() => navigate(value)}
              aria-label={labels[language][value]}
              title={labels[language][value]}
            >
              <Icon size={18} />
              <span>{labels[language][value]}</span>
              {value === "assistant" && !collapsed && <small>LAB</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <ShieldCheck size={19} />
          {!collapsed && (
            <div>
              <strong>Lokální. Soukromé. Vaše.</strong>
              <small>Žádný cloud není potřeba.</small>
            </div>
          )}
        </div>
        <div className="version">
          {!collapsed && "VoiceNote AI Studio · "}0.1.0
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <span className="breadcrumb">
            Studio <span>/</span>{" "}
            <strong>
              {selected ? "Detail nahrávky" : labels[language][page]}
            </strong>
          </span>
          <form
            className="global-search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate("library");
            }}
          >
            <Search size={16} />
            <input
              ref={searchRef}
              aria-label="Globální vyhledávání"
              placeholder="Hledat ve studiu…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <kbd>⌘ K</kbd>
          </form>
          <div className="top-status">
            {busy ? (
              <span className="badge">
                <span className="dot live" /> Aktivní zdroje
              </span>
            ) : (
              <span className="local-status">
                <span className={modelCount ? "dot green" : "dot"} /> Lokální AI
              </span>
            )}
            <span
              title={
                shellReady || offlineReady
                  ? "Rozhraní je v offline cache"
                  : "Offline cache zatím neověřena"
              }
              className="offline-status"
            >
              {!online && <WifiOff size={15} />}{" "}
              {!online
                ? "Offline"
                : shellReady || offlineReady
                  ? "Offline připraveno"
                  : "Online"}
            </span>
            <button
              className="icon-button"
              aria-label="Přepnout vzhled"
              onClick={() => setTheme(theme === "light" ? "dark" : "light")}
            >
              {theme === "light" ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>
        {needRefresh && (
          <div className="update-banner">
            <span>
              Je připravena nová verze.
              {busy ? " Aktualizace počká na ukončení nahrávání." : ""}
            </span>
            <button
              disabled={busy}
              onClick={() => void updateServiceWorker(true)}
            >
              Aktualizovat
            </button>
          </div>
        )}
        <main id="main">
          <Suspense fallback={<div className="skeleton" />}>
            {selected ? (
              <Editor
                key={selected}
                id={selected}
                back={() => setSelected("")}
                notify={notify}
              />
            ) : page === "dashboard" ? (
              <>
                <DashboardHeading />
                <div className="dashboard-grid">
                  <div>
                    <Recorder
                      notify={notify}
                      onSaved={recordingSaved}
                      onBusy={setBusy}
                    />
                    <Recent open={open} navigate={navigate} />
                  </div>
                  <DashboardSide
                    navigate={navigate}
                    usage={space.usage}
                    capacity={space.quota}
                    modelCount={modelCount}
                  />
                </div>
              </>
            ) : page === "voice" || page === "meeting" || page === "screen" ? (
              <>
                <div className="page-heading">
                  <div>
                    <span className="eyebrow">ZACHYŤTE KAŽDÝ DETAIL</span>
                    <h1>{labels[language][page]}</h1>
                    <p>Oprávnění udělujete vždy přímo v prohlížeči.</p>
                  </div>
                </div>
                <div className="standalone-recorder">
                  <Recorder
                    key={page}
                    initialMode={page}
                    notify={notify}
                    onSaved={recordingSaved}
                    onBusy={setBusy}
                  />
                </div>
              </>
            ) : page === "models" ? (
              <Models notify={notify} />
            ) : page === "import" ? (
              <Import notify={notify} open={open} />
            ) : page === "projects" ? (
              <Projects open={open} notify={notify} />
            ) : page === "settings" ? (
              <Settings
                notify={notify}
                theme={theme}
                setTheme={setTheme}
                language={language}
                setLanguage={setLanguage}
                usage={space.usage}
                capacity={space.quota}
                install={
                  installEvent
                    ? async () => {
                        await installEvent.prompt();
                        await installEvent.userChoice;
                        setInstallEvent(undefined);
                      }
                    : undefined
                }
              />
            ) : (
              <>
                {(page === "transcription" || page === "assistant") && (
                  <div className="notice">
                    Vyberte položku z knihovny. V detailu najdete editovatelný
                    přepis, lokální AI nástroje, zápis i tabulku úkolů.
                  </div>
                )}
                <Library
                  key={search}
                  open={open}
                  notify={notify}
                  search={search}
                />
              </>
            )}
          </Suspense>
        </main>
        <footer className="app-footer">
          <span>
            <ShieldCheck size={12} /> Vaše data neopouštějí toto zařízení.
          </span>
          <span>Vytvořeno pro myšlenky, na kterých záleží.</span>
        </footer>
      </div>
      {toast && (
        <div role="status" className="toast">
          <span>{toast}</span>
          <button
            className="icon-button"
            aria-label="Zavřít oznámení"
            onClick={() => setToast("")}
          >
            <X size={17} />
          </button>
        </div>
      )}
      <nav className="mobile-nav">
        {nav
          .filter(([p]) =>
            ["dashboard", "voice", "library", "models", "settings"].includes(p),
          )
          .map(([p, Icon]) => (
            <button
              disabled={busy}
              className={page === p ? "active" : ""}
              key={p}
              onClick={() => navigate(p)}
            >
              <Icon size={20} />
              <span>{labels[language][p]}</span>
            </button>
          ))}
      </nav>
    </div>
  );
}
