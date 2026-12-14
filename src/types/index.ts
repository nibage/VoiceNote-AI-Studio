export type RecordingMode = "voice" | "meeting" | "screen";
export type RecordingStatus = "recording" | "paused" | "saved" | "interrupted";
export interface Bookmark {
  id: string;
  time: number;
  text: string;
}
export interface Segment {
  id: string;
  start: number;
  end: number;
  text: string;
  speaker?: string;
}
export interface Task {
  id: string;
  text: string;
  owner: string;
  due: string;
  priority: string;
  status: string;
  time: number;
}
export interface Recording {
  id: string;
  title: string;
  kind: RecordingMode | "import" | "note";
  createdAt: number;
  updatedAt: number;
  duration: number;
  bytes: number;
  mime: string;
  status: RecordingStatus;
  favorite: boolean;
  archived: boolean;
  tags: string[];
  folder: string;
  projectId?: string;
  notes: string;
  bookmarks: Bookmark[];
  captureSettings?: string;
}
export interface RecordingChunk {
  id?: number;
  recordingId: string;
  track: string;
  sequence: number;
  data: Blob;
}
export interface Transcript {
  recordingId: string;
  segments: Segment[];
  language: string;
  model: string;
  updatedAt: number;
  completedSamples: number;
}
export interface Summary {
  recordingId: string;
  text: string;
  tasks: Task[];
  model: string;
  updatedAt: number;
}
export interface Project {
  id: string;
  title: string;
  createdAt: number;
}
export interface ProcessingJob {
  id: string;
  recordingId: string;
  state: "running" | "cancelled" | "error" | "done";
  progress: number;
  error?: string;
}
export interface ModelState {
  id: string;
  verifiedAt: number;
  files: string[];
  backend: "wasm" | "webgpu";
}
export type Page =
  | "dashboard"
  | "voice"
  | "meeting"
  | "screen"
  | "import"
  | "transcription"
  | "assistant"
  | "library"
  | "projects"
  | "models"
  | "settings";
export interface ModelProfile {
  id: string;
  name: string;
  purpose: "asr" | "text";
  size: string;
  memory: string;
  license: string;
  dtype: "q8" | "q4";
  experimental?: boolean;
}
