import type { Shape } from "@/shop/catalog";

const PATHS: Record<Shape, { body: string; lines: string }> = {
  jacket: {
    body: "M78 40 Q100 18 122 40 L150 54 L176 124 L154 134 L142 104 L144 186 L56 186 L58 104 L46 134 L24 124 L50 54 Z",
    lines: "M100 48 V186 M78 40 Q100 62 122 40 M68 142 H90 M110 142 H132",
  },
  fleece: {
    body: "M80 38 H120 L148 54 L172 124 L150 134 L140 106 V184 H60 V106 L50 134 L28 124 L52 54 Z",
    lines: "M100 38 V92 M80 38 V52 H120 V38 M60 174 H140",
  },
  pack: {
    body: "M62 58 Q62 30 100 30 Q138 30 138 58 L146 172 Q146 186 130 186 H70 Q54 186 54 172 Z",
    lines: "M60 82 H140 M70 116 H130 V166 H70 Z M88 30 V18 H112 V30 M100 82 V98",
  },
};

export function ProductArt({ shape, hex }: { shape: Shape; hex: string }) {
  return (
    <svg className="art" viewBox="0 0 200 204" aria-hidden="true">
      <path d={PATHS[shape].body} fill={hex} />
      <path d={PATHS[shape].lines} fill="none" stroke="#fff" strokeOpacity=".55" strokeWidth="2" />
    </svg>
  );
}
