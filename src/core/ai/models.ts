import type { ModelProfile } from "../../types";
export const models: ModelProfile[] = [
  {
    id: "Xenova/whisper-tiny",
    name: "Whisper Tiny",
    purpose: "asr",
    size: "~45 MB",
    memory: "0,5–1 GB RAM",
    license: "Apache-2.0 (váhy ONNX), MIT (Whisper)",
    dtype: "q8",
  },
  {
    id: "Xenova/whisper-base",
    name: "Whisper Base",
    purpose: "asr",
    size: "~85 MB",
    memory: "1–2 GB RAM",
    license: "Apache-2.0 / MIT",
    dtype: "q8",
  },
  {
    id: "Xenova/whisper-small",
    name: "Whisper Small",
    purpose: "asr",
    size: "~270 MB",
    memory: "2–4 GB RAM",
    license: "Apache-2.0 / MIT",
    dtype: "q8",
  },
  {
    id: "Xenova/whisper-medium",
    name: "Whisper Medium",
    purpose: "asr",
    size: "~850 MB",
    memory: "4–8 GB RAM",
    license: "Apache-2.0 / MIT",
    dtype: "q8",
    experimental: true,
  },
  {
    id: "onnx-community/Qwen2.5-0.5B-Instruct",
    name: "Qwen 2.5 · 0.5B Instruct",
    purpose: "text",
    size: "~400 MB",
    memory: "1,5–3 GB RAM",
    license: "Apache-2.0",
    dtype: "q4",
    experimental: true,
  },
];
export const defaultASR = models[0].id;
export const assistantModel = models[4].id;
