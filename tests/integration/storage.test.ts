import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, expect, it } from "vitest";
import Dexie from "dexie";
import {
  StudioDB,
  db,
  newRecording,
  deleteRecording,
  recoverInterrupted,
} from "../../src/core/storage/db";
beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(async () => {
  await db.delete();
});
describe("local persistence", () => {
  it("persists recording chunks and removes related data atomically", async () => {
    const r = newRecording("Test", "voice", "audio/webm");
    await db.recordings.add(r);
    await db.chunks.add({
      recordingId: r.id,
      sequence: 0,
      track: "mix",
      data: new Blob(["test"]),
    });
    await db.transcripts.add({
      recordingId: r.id,
      segments: [],
      language: "czech",
      model: "manual",
      updatedAt: 0,
      completedSamples: 0,
    });
    db.close();
    await db.open();
    expect((await db.recordings.get(r.id))?.title).toBe("Test");
    expect(await db.chunks.count()).toBe(1);
    await deleteRecording(r.id);
    expect(await db.recordings.count()).toBe(0);
    expect(await db.chunks.count()).toBe(0);
    expect(await db.transcripts.count()).toBe(0);
  });
  it("marks unfinished recordings and AI jobs for recovery without dropping media", async () => {
    const r = {
      ...newRecording("Crash", "meeting"),
      status: "paused" as const,
    };
    await db.recordings.add(r);
    await db.chunks.add({
      recordingId: r.id,
      sequence: 0,
      track: "mix",
      data: new Blob(["partial"]),
    });
    await db.jobs.add({
      id: "job",
      recordingId: r.id,
      state: "running",
      progress: 50,
    });
    await recoverInterrupted();
    expect((await db.recordings.get(r.id))?.status).toBe("interrupted");
    expect(await db.chunks.count()).toBe(1);
    expect((await db.jobs.get("job"))?.state).toBe("cancelled");
  });
  it("migrates version 1 metadata to version 2", async () => {
    const name = "migration-test";
    await Dexie.delete(name);
    const old = new Dexie(name);
    old.version(1).stores({
      recordings: "id, createdAt, kind, projectId",
      chunks: "++id, recordingId, [recordingId+track+sequence]",
      transcripts: "recordingId",
      summaries: "recordingId",
      projects: "id",
      jobs: "id, recordingId",
      models: "id",
    });
    await old
      .table("recordings")
      .add({ id: "legacy", title: "Legacy", createdAt: 0 });
    old.close();
    const next = new StudioDB(name);
    await next.open();
    const r = await next.recordings.get("legacy");
    expect(r?.folder).toBe("");
    expect(r?.tags).toEqual([]);
    expect(r?.archived).toBe(false);
    await next.delete();
  });
});
