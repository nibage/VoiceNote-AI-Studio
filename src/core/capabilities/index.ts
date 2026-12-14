export function capabilities() {
  return {
    microphone: !!navigator.mediaDevices?.getUserMedia,
    screen: !!navigator.mediaDevices?.getDisplayMedia,
    recorder: typeof MediaRecorder !== "undefined",
    webgpu: "gpu" in navigator,
    opfs: !!navigator.storage?.getDirectory,
    fileSystem: "showSaveFilePicker" in window,
    pwa: "serviceWorker" in navigator,
  };
}
export function chooseMime(video: boolean) {
  const choices = video
    ? [
        "video/webm;codecs=vp9,opus",
        "video/webm;codecs=vp8,opus",
        "video/webm",
        "video/mp4",
      ]
    : [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/ogg;codecs=opus",
        "audio/mp4",
      ];
  return choices.find((type) => MediaRecorder.isTypeSupported(type)) ?? "";
}
