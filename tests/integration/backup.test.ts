import "fake-indexeddb/auto";
import { beforeEach, afterEach, describe, it, expect } from "vitest";
import { zipSync, strToU8 } from "fflate";
import { db, newRecording } from "../../src/core/storage/db";
import { restoreBackup } from "../../src/features/export/files";
beforeEach(async () => {
  await db.delete();
  await db.open();
});
afterEach(async () => {
  await db.delete();
});
function file(manifest: unknown, media = true) {
  return new File(
    [
      new Uint8Array(
        zipSync({
          "manifest.json": strToU8(JSON.stringify(manifest)),
          ...(media ? { "media/0.bin": new Uint8Array([1, 2, 3]) } : {}),
        }),
      ),
    ],
    "backup.zip",
    { type: "application/zip" },
  );
}
function manifest() {
  const r = newRecording("Obnovená položka", "voice", "audio/webm");
  r.bytes = 3;
  return {
    format: "voicenote-backup",
    version: 1,
    recordings: [r],
    transcripts: [],
    summaries: [],
    projects: [],
    chunks: [
      {
        recordingId: r.id,
        track: "mix",
        sequence: 0,
        path: "media/0.bin",
        mime: "audio/webm",
      },
    ],
  };
}
describe("untrusted backup restore", () => {
  it("restores copies and does not overwrite an existing item", async () => {
    const data = manifest();
    data.recordings[0].archived = true;
    await db.recordings.add(data.recordings[0]);
    await restoreBackup(file(data));
    const all = await db.recordings.toArray();
    expect(all).toHaveLength(2);
    expect(new Set(all.map((r) => r.id)).size).toBe(2);
    expect(await db.chunks.count()).toBe(1);
    expect(
      all.every((record) => record.kind === "voice" && record.archived),
    ).toBe(true);
  });
  it("rejects missing media before writing any data", async () => {
    await expect(restoreBackup(file(manifest(), false))).rejects.toThrow(
      "chybí mediální blok",
    );
    expect(await db.recordings.count()).toBe(0);
  });
  it("rejects an incomplete manifest even if its remaining files exist", async () => {
    const data = manifest();
    data.recordings[0].bytes = 9;
    await expect(restoreBackup(file(data))).rejects.toThrow(
      "Velikost médií neodpovídá",
    );
    expect(await db.recordings.count()).toBe(0);
  });
  it("rejects repeated blob references that could amplify memory use", async () => {
    const data = manifest();
    data.chunks.push({ ...data.chunks[0], sequence: 1 });
    await expect(restoreBackup(file(data))).rejects.toThrow(
      "Duplicitní mediální blok",
    );
    expect(await db.recordings.count()).toBe(0);
  });
  it("rejects unknown versions and malformed numbers atomically", async () => {
    await expect(
      restoreBackup(file({ ...manifest(), version: 9 })),
    ).rejects.toThrow("Nepodporovaná záloha");
    const data = manifest();
    data.recordings[0].duration = -4;
    await expect(restoreBackup(file(data))).rejects.toThrow("Neplatné číslo");
    expect(await db.recordings.count()).toBe(0);
  });
});
