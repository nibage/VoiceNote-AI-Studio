import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { copyFileSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { resolve, join } from "node:path";

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  plugins: [
    react(),
    {
      name: "local-onnx-runtime",
      buildStart() {
        mkdirSync("public/ort", { recursive: true });
        const target = resolve("public/ort");
        for (const file of readdirSync(target)) {
          if (/^ort-wasm[^/\\]*\.(mjs|wasm)$/.test(file))
            unlinkSync(join(target, file));
        }
        copyFileSync(
          resolve(
            "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.mjs",
          ),
          join(target, "ort-wasm-simd-threaded.asyncify.mjs"),
        );
      },
    },
    VitePWA({
      registerType: "prompt",
      includeAssets: ["icons/*", "ort/*.wasm", "ort/*.mjs"],
      manifest: {
        name: "VoiceNote AI Studio",
        short_name: "VoiceNote",
        lang: "cs",
        description: "Your voice. Your data. Your AI.",
        theme_color: "#171717",
        background_color: "#171717",
        display: "standalone",
        start_url: ".",
        scope: ".",
        icons: [
          { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
          {
            src: "icons/icon-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "any maskable",
          },
        ],
      },
      workbox: {
        maximumFileSizeToCacheInBytes: 300_000_000,
        globPatterns: ["**/*.{js,css,html,png,svg,wasm,mjs}"],
        navigateFallback: "index.html",
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  worker: { format: "es" },
  test: {
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    environment: "node",
  },
});
