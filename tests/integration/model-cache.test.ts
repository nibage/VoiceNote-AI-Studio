import { beforeEach, afterEach, expect, it, vi } from "vitest";
import {
  putModelFile,
  matchModelFile,
  deleteModelFiles,
  touchedModelFiles,
} from "../../src/core/ai/model-cache";
class MemoryFile {
  file = new File([], "weight");
  async getFile() {
    return this.file;
  }
  async createWritable() {
    const chunks: Uint8Array<ArrayBuffer>[] = [];
    return new WritableStream<Uint8Array>({
      write(chunk) {
        chunks.push(new Uint8Array(chunk));
      },
      close: () => {
        this.file = new File(chunks, "weight");
      },
    });
  }
}
class MemoryDirectory {
  directories = new Map<string, MemoryDirectory>();
  files = new Map<string, MemoryFile>();
  async getDirectoryHandle(
    name: string,
    options: { create?: boolean } = {},
  ): Promise<MemoryDirectory> {
    if (!this.directories.has(name)) {
      if (!options.create) throw new DOMException("missing", "NotFoundError");
      this.directories.set(name, new MemoryDirectory());
    }
    return this.directories.get(name)!;
  }
  async getFileHandle(name: string, options: { create?: boolean } = {}) {
    if (!this.files.has(name)) {
      if (!options.create) throw new DOMException("missing", "NotFoundError");
      this.files.set(name, new MemoryFile());
    }
    return this.files.get(name)!;
  }
  async removeEntry(name: string) {
    this.directories.delete(name);
    this.files.delete(name);
  }
}
let root: MemoryDirectory;
let cache: Map<string, Response>;
const url =
  "https://huggingface.co/owner/model/resolve/main/onnx/model_q4.onnx";
beforeEach(() => {
  root = new MemoryDirectory();
  cache = new Map();
  touchedModelFiles.clear();
  vi.stubGlobal("navigator", { storage: { getDirectory: async () => root } });
  vi.stubGlobal("caches", {
    open: async () => ({
      match: async (key: string) => cache.get(key)?.clone(),
      put: async (key: string, value: Response) => {
        cache.set(key, value.clone());
      },
      keys: async () => [...cache.keys()].map((key) => new Request(key)),
      delete: async (key: Request | string) =>
        cache.delete(typeof key === "string" ? key : key.url),
    }),
  });
});
afterEach(() => vi.unstubAllGlobals());
it("retains small metadata in CacheStorage", async () => {
  await putModelFile(url, new Response("metadata"));
  expect(await (await matchModelFile(url))?.text()).toBe("metadata");
  expect(root.directories.size).toBe(0);
});
it("streams large weights to OPFS, detects truncation and removes model-owned orphan files", async () => {
  const data = new Uint8Array(33 * 1024 * 1024);
  data[0] = 67;
  data[data.length - 1] = 88;
  await putModelFile(
    url,
    new Response(data, { headers: { "content-length": String(data.length) } }),
  );
  expect((await cache.get(url)!.clone().text()).length).toBe(0);
  const bytes = new Uint8Array(
    await (await matchModelFile(url))!.arrayBuffer(),
  );
  expect(bytes.length).toBe(data.length);
  expect(bytes[0]).toBe(67);
  expect(bytes.at(-1)).toBe(88);
  const directory = await (
    await root.getDirectoryHandle("voicenote-models")
  ).getDirectoryHandle("owner%2Fmodel");
  [...directory.files.values()][0].file = new File(["truncated"], "weight");
  expect(await matchModelFile(url)).toBeUndefined();
  await deleteModelFiles("owner/model");
  expect(cache.size).toBe(0);
  expect(
    (await root.getDirectoryHandle("voicenote-models")).directories.size,
  ).toBe(0);
});
