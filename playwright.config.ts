import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 45000,
  expect: { timeout: 10000 },
  use: {
    channel: process.platform === "win32" ? "chrome" : undefined,
    baseURL: "http://127.0.0.1:4173",
    trace: "off",
    serviceWorkers: process.env.TEST_ALLOW_SW === "1" ? "allow" : "block",
    screenshot: "only-on-failure",
    permissions: ["microphone"],
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
      ],
    },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer:
    process.env.PLAYWRIGHT_EXTERNAL_SERVER === "1"
      ? undefined
      : {
          command: "npm run preview -- --port 4173 --strictPort",
          port: 4173,
          reuseExistingServer: !process.env.CI,
        },
});
