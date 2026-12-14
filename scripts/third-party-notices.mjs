import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const items = [];
const notices = [];
for (const [path, pkg] of Object.entries(lock.packages)) {
  if (!path) continue;
  const name = path.slice(path.lastIndexOf("node_modules/") + 13);
  items.push({
    name,
    version: pkg.version,
    license: pkg.license ?? "See upstream package",
    source: pkg.resolved,
  });
  if (!existsSync(path)) continue;
  const files = readdirSync(path).filter((f) =>
    /^(licen[sc]e|copying|notice)(\.|$)/i.test(f),
  );
  for (const file of files) {
    try {
      notices.push(
        `\n===== ${name}@${pkg.version} / ${file} =====\n${readFileSync(`${path}/${file}`, "utf8")}`,
      );
    } catch {
      /* A license path may be a directory. */
    }
  }
}
writeFileSync(
  "docs/third-party-licenses.json",
  JSON.stringify(items, null, 2) + "\n",
);
writeFileSync("public/third-party-licenses.txt", notices.join("\n"));
