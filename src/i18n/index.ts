import type { Page } from "../types";
export type Language = "cs" | "en";
export const labels: Record<Language, Record<Page, string>> = {
  cs: {
    dashboard: "Přehled",
    voice: "Hlasové poznámky",
    meeting: "Meeting Recorder",
    screen: "Screen Recorder",
    import: "Import médií",
    transcription: "AI přepis",
    assistant: "AI asistent",
    library: "Knihovna",
    projects: "Projekty",
    models: "Správa AI modelů",
    settings: "Nastavení",
  },
  en: {
    dashboard: "Overview",
    voice: "Voice notes",
    meeting: "Meeting Recorder",
    screen: "Screen Recorder",
    import: "Import media",
    transcription: "AI transcription",
    assistant: "AI assistant",
    library: "Library",
    projects: "Projects",
    models: "AI models",
    settings: "Settings",
  },
};
