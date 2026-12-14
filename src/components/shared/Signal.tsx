import { useEffect, useRef } from "react";
export function Signal({
  analyser,
  compact = false,
}: {
  analyser?: AnalyserNode;
  compact?: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const samples = new Uint8Array(analyser?.fftSize ?? 256);
    let frame = 0;
    const draw = () => {
      canvas.width = canvas.clientWidth * devicePixelRatio;
      canvas.height = canvas.clientHeight * devicePixelRatio;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.strokeStyle = "#f35421";
      context.lineWidth = 2 * devicePixelRatio;
      context.beginPath();
      if (analyser) analyser.getByteTimeDomainData(samples);
      else samples.fill(128);
      for (let i = 0; i < samples.length; i++) {
        const x = (i / (samples.length - 1)) * canvas.width;
        const y = (samples[i] / 256) * canvas.height;
        if (i === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
      frame = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(frame);
  }, [analyser]);
  return (
    <canvas
      ref={ref}
      className={compact ? "signal compact" : "signal"}
      aria-label={
        analyser
          ? "Skutečný průběh vstupního signálu"
          : "Žádný aktivní zvukový vstup"
      }
    />
  );
}
