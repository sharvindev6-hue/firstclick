import { useEffect, useRef } from "react";

const spectrum = [
  "#ff5842",
  "#ff902b",
  "#ffc600",
  "#82cf39",
  "#00ba91",
  "#1bb3ff",
  "#5266ff",
  "#ad59ff",
  "#fc64b7",
];

export function DotField() {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = canvas.current!;
    const draw = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2);
      el.width = w * ratio;
      el.height = h * ratio;
      const c = el.getContext("2d")!;
      c.scale(ratio, ratio);
      for (let x = 0; x < w + 1; x += 10) {
        const u = x / w;
        const wave =
          0.26 + 0.125 * Math.sin(u * 5.8 - 0.8) + 0.045 * Math.sin(u * 13);
        const edge = Math.pow(Math.abs(2 * u - 1), 1.65);
        for (let y = 0; y < h; y += 10) {
          const v = y / h;
          const d = (v - wave) / (0.06 + 0.12 * edge);
          const amount =
            Math.exp(-d * d) *
            (0.11 + 0.89 * edge) *
            Math.min(1, Math.max(0, (y - 70) / 70));
          if (amount < 0.022) continue;
          c.fillStyle =
            spectrum[Math.min(8, Math.max(0, Math.floor(u * 8.9 + d * 1.65)))]!;
          c.globalAlpha = Math.min(0.95, amount * 1.4);
          c.beginPath();
          c.arc(x, y, 0.7 + amount * 3, 0, Math.PI * 2);
          c.fill();
        }
      }
      for (let y = h * 0.44; y < h; ) {
        const k = (y / h - 0.44) * 2;
        const gap = 12 + 27 * k;
        c.fillStyle = "#85869a";
        c.globalAlpha = Math.min(0.34, k * 1.6);
        for (let x = (w / 2) % gap; x < w; x += gap) {
          c.beginPath();
          c.arc(x, y, 0.6 + k, 0, Math.PI * 2);
          c.fill();
        }
        y += gap * (0.32 + 0.55 * k);
      }
    };
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <canvas className="dots" ref={canvas} aria-hidden />;
}

export function Ground() {
  return (
    <mesh rotation-x={-Math.PI / 2} receiveShadow>
      <planeGeometry args={[120, 120]} />
      <shadowMaterial transparent opacity={0.12} />
    </mesh>
  );
}
