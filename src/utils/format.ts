export function time(seconds: number) {
  const n = Math.max(0, Math.floor(seconds || 0));
  return [Math.floor(n / 3600), Math.floor(n / 60) % 60, n % 60]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
}
export function size(bytes: number) {
  return bytes < 1024 * 1024
    ? `${(bytes / 1024).toFixed(0)} KB`
    : bytes < 1024 ** 3
      ? `${(bytes / 1024 ** 2).toFixed(1)} MB`
      : `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}
export function errorMessage(error: unknown) {
  if (error instanceof DOMException && error.name === "NotAllowedError")
    return "Oprávnění bylo odmítnuto nebo sdílení zrušeno. Povolte přístup v prohlížeči.";
  return error instanceof Error ? error.message : String(error);
}
