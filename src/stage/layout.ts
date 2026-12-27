import type { Vector3Tuple } from "three";

const RADIUS = 14.5;
export const SCREEN = { width: 5, height: (5 * 760) / 1120, lift: 1 };

/** Pages stand in a half circle facing the middle, in the order they were first reached. */
export function pagePlace(index: number, total: number) {
  const slots = Math.max(5, total);
  const spread = Math.min(2.2, slots * 0.33);
  const angle =
    -spread / 2 +
    (spread * (index + (slots - Math.max(total, 1)) / 2)) / (slots - 1);
  const position: Vector3Tuple = [
    Math.sin(angle) * RADIUS,
    0,
    4 - Math.cos(angle) * RADIUS,
  ];
  return {
    position,
    turn: -angle,
    scale: Math.min(1, (spread * RADIUS) / (slots - 1) / 5.6),
  };
}

export function standingPlace(
  page: ReturnType<typeof pagePlace>,
  walker: number,
  walkers: number,
): Vector3Tuple {
  const side = (walker - (walkers - 1) / 2) * 1.24;
  const front = 3.6 + (walker % 2) * 1.65;
  const [x, , z] = page.position;
  const sin = Math.sin(page.turn);
  const cos = Math.cos(page.turn);
  return [x + side * cos + front * sin, 0, z - side * sin + front * cos];
}

export const arrivalPlace = (walker: number, walkers: number): Vector3Tuple => [
  (walker - (walkers - 1) / 2) * 1.65,
  0,
  -0.4 + (walker % 2) * 0.9,
];
