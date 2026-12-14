import Dexie, { type EntityTable } from "dexie";
import type {
  Recording,
  RecordingChunk,
  Transcript,
  Summary,
  Project,
  ProcessingJob,
  ModelState,
} from "../../types";

export class StudioDB extends Dexie {
  recordings!: EntityTable<Recording, "id">;
  chunks!: EntityTable<RecordingChunk, "id">;
  transcripts!: EntityTable<Transcript, "recordingId">;
  summaries!: EntityTable<Summary, "recordingId">;
  projects!: EntityTable<Project, "id">;
  jobs!: EntityTable<ProcessingJob, "id">;
  models!: EntityTable<ModelState, "id">;
  constructor(name = "voicenote-studio") {
    super(name);
    this.version(1).stores({
      recordings: "id, createdAt, kind, projectId",
      chunks: "++id, recordingId, [recordingId+track+sequence]",
      transcripts: "recordingId",
      summaries: "recordingId",
      projects: "id",
      jobs: "id, recordingId",
      models: "id",
    });
    this.version(2)
      .stores({ recordings: "id, createdAt, kind, projectId, folder, *tags" })
      .upgrade((tx) =>
        tx
          .table("recordings")
          .toCollection()
          .modify((r) => {
            r.folder ??= "";
            r.archived ??= false;
            r.tags ??= [];
          }),
      );
  }
}
export const db = new StudioDB();
export async function deleteRecording(id: string) {
  await db.transaction(
    "rw",
    [db.recordings, db.chunks, db.transcripts, db.summaries, db.jobs],
    async () => {
      await db.chunks.where("recordingId").equals(id).delete();
      await db.transcripts.delete(id);
      await db.summaries.delete(id);
      await db.jobs.where("recordingId").equals(id).delete();
      await db.recordings.delete(id);
    },
  );
}
export async function mediaBlob(id: string, track = "mix") {
  const recording = await db.recordings.get(id);
  const chunks = await db.chunks
    .where("recordingId")
    .equals(id)
    .filter((c) => c.track === track)
    .sortBy("sequence");
  return new Blob(
    chunks.map((c) => c.data),
    { type: track === "mix" ? recording?.mime : chunks[0]?.data.type },
  );
}
export async function quota() {
  const value = await navigator.storage?.estimate?.();
  return { usage: value?.usage ?? 0, quota: value?.quota ?? 0 };
}
export async function ensureSpace(bytes = 10 * 1024 * 1024) {
  const space = await quota();
  if (space.quota && space.quota - space.usage < bytes)
    throw new Error(
      "Nedostatek místa. Exportujte a odstraňte starší nahrávky.",
    );
}
export async function recoverInterrupted() {
  await db.recordings.toCollection().modify((r) => {
    if (r.status === "recording" || r.status === "paused")
      r.status = "interrupted";
  });
  await db.jobs.toCollection().modify((j) => {
    if (j.state === "running") j.state = "cancelled";
  });
}
export function newRecording(
  title: string,
  kind: Recording["kind"],
  mime = "",
): Recording {
  return {
    id: crypto.randomUUID(),
    title,
    kind,
    mime,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    duration: 0,
    bytes: 0,
    status: "saved",
    favorite: false,
    archived: false,
    tags: [],
    folder: "",
    notes: "",
    bookmarks: [],
  };
}
