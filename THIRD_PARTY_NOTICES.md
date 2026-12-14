# Third party notices

Runtime and development versions are pinned in `package-lock.json`. An inventory with package names, versions, license metadata and sources is in [docs/third-party-licenses.json](docs/third-party-licenses.json). The installed packages' available LICENSE/COPYING/NOTICE texts are collected in [public/third-party-licenses.txt](public/third-party-licenses.txt) and distributed with the app. Regenerate with `node scripts/third-party-notices.mjs` after changing dependencies. Packages not installed on the build platform retain their upstream metadata in the inventory.

| Main dependency                           | Purpose                     | License    |
| ----------------------------------------- | --------------------------- | ---------- |
| React / React DOM                         | UI                          | MIT        |
| TypeScript / Transformers.js              | Types / browser inference   | Apache-2.0 |
| ONNX Runtime Web                          | Local WASM/WebGPU inference | MIT        |
| Dexie / dexie-react-hooks                 | IndexedDB                   | Apache-2.0 |
| Lucide React                              | Icons                       | ISC        |
| docx                                      | Local document generation   | MIT        |
| fflate                                    | Local ZIP                   | MIT        |
| Vite / Vitest / vite-plugin-pwa / Workbox | Build, tests, offline       | MIT        |
| Playwright                                | Browser tests               | Apache-2.0 |
| ESLint / Prettier                         | Quality tools               | MIT        |

No weights or user media are committed. Whisper ONNX profiles `Xenova/whisper-{tiny,base,small,medium}` are offered under Apache-2.0; the original OpenAI Whisper project is MIT. Qwen2.5-0.5B-Instruct and its ONNX conversion are Apache-2.0. Download sources and license links are shown in the model manager. These are multilingual profiles, not English-only `.en` variants. Weights are currently loaded from upstream `main`; model revision pinning is on the roadmap.

The optional real-model test uses `jfk.wav` hosted in Xenova/transformers.js-docs. The content is a US presidential public speech; the repository's app does not ship this audio. Other recording tests create their own oscillator, canvas and browser fake-device inputs; no real meeting or personal recording is included.

The application has no analytics. Workbox's dependency distribution can include unused integration modules; the configured service worker only uses precaching and does not enable analytics.
