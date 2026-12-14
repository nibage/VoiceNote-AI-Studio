const CACHE_NAME = "voicenote-models-v1";
const OPFS_ROOT = "voicenote-models";
const FILE_HEADER = "x-voicenote-opfs-file";
const SIZE_HEADER = "x-voicenote-size";
export const touchedModelFiles = new Set<string>();
function modelDirectory(url: string) {
  return encodeURIComponent(
    new URL(url).pathname.split("/").filter(Boolean).slice(0, 2).join("/"),
  );
}
async function modelRoot() {
  return (await navigator.storage.getDirectory()).getDirectoryHandle(
    OPFS_ROOT,
    { create: true },
  );
}
async function fileName(url: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url)),
    ),
  )
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
export async function matchModelFile(
  url: string,
): Promise<Response | undefined> {
  const response = await (await caches.open(CACHE_NAME)).match(url);
  if (!response) return undefined;
  const name = response.headers.get(FILE_HEADER);
  if (!name) {
    touchedModelFiles.add(url);
    return response;
  }
  if (
    !/^[a-f0-9]{64}$/.test(name) ||
    typeof navigator.storage?.getDirectory !== "function"
  )
    return undefined;
  try {
    const directory = await (
      await modelRoot()
    ).getDirectoryHandle(modelDirectory(url));
    const file = await (await directory.getFileHandle(name)).getFile();
    if (file.size !== Number(response.headers.get(SIZE_HEADER)) || !file.size)
      return undefined;
    touchedModelFiles.add(url);
    return new Response(file, {
      headers: {
        "content-length": String(file.size),
        "content-type": "application/octet-stream",
      },
    });
  } catch {
    return undefined;
  }
}
export async function putModelFile(url: string, response: Response) {
  const cache = await caches.open(CACHE_NAME);
  const bytes = Number(response.headers.get("content-length"));
  // Chromium can reject large single CacheStorage entries even with free quota.
  // Stream weights to OPFS; publish the small manifest only after an exact write.
  if (
    bytes > 32 * 1024 * 1024 &&
    typeof navigator.storage?.getDirectory === "function" &&
    response.body
  ) {
    const directory = await (
      await modelRoot()
    ).getDirectoryHandle(modelDirectory(url), { create: true });
    const name = await fileName(url);
    const handle = await directory.getFileHandle(name, { create: true });
    await response.body.pipeTo(await handle.createWritable());
    const file = await handle.getFile();
    if (file.size !== bytes) throw new Error("Neúplný zápis modelu do OPFS.");
    await cache.put(
      url,
      new Response("", {
        headers: { [FILE_HEADER]: name, [SIZE_HEADER]: String(bytes) },
      }),
    );
  } else await cache.put(url, response);
  touchedModelFiles.add(url);
}
export async function deleteModelFiles(model: string) {
  const cache = await caches.open(CACHE_NAME);
  for (const key of await cache.keys())
    if (new URL(key.url).pathname.includes(`/${model}/`))
      await cache.delete(key);
  if (typeof navigator.storage?.getDirectory === "function") {
    try {
      await (
        await modelRoot()
      ).removeEntry(encodeURIComponent(model), { recursive: true });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "NotFoundError"))
        throw error;
    }
  }
}
