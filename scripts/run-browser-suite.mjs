import { spawnSync } from "node:child_process";
import process from "node:process";
const mode = process.argv[2];
const args =
  mode === "assistant"
    ? ["--grep", "real Qwen"]
    : mode === "models"
      ? ["--grep", "real Tiny"]
      : ["--grep", "offline shell"];
const result = spawnSync(
  process.execPath,
  ["node_modules/@playwright/test/cli.js", "test", ...args],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      TEST_ALLOW_SW: "1",
      ...(mode === "models" || mode === "assistant"
        ? { RUN_MODEL_TESTS: "1" }
        : {}),
    },
  },
);
process.exit(result.status ?? 1);
