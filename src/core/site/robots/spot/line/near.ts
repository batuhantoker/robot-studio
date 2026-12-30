/** Where to look for a better place: near where something stands first, in steps, further and further out. */

/** Along the line, away from it, and up (m). */
export interface Off {
  x: number;
  y: number;
  up: number;
}

const NONE: Off = { x: 0, y: 0, up: 0 };
/** Up or down a step counts as so much less far than along the floor. */
const RISE = 0.7;

const far = ({ x, y, up }: Off): number => Math.hypot(x, y, RISE * up);
const steps = (from: number, to: number, by: number): number[] => { const least = Math.ceil(from / by - 1e-9), most = Math.floor(to / by + 1e-9); return Array.from({ length: most - least + 1 }, (_, i) => +((least + i) * by).toFixed(3) + 0); };

export interface Range {
  x: readonly [number, number];
  y: readonly [number, number];
  up?: readonly [number, number];
}

/** All within that range so far apart, the nearest first. */
export function round({ x, y, up = [0, 0] }: Range, apart: number, rise = apart, from = NONE): Off[] {
  const all = steps(x[0], x[1], apart).flatMap((dx) => steps(y[0], y[1], apart).flatMap((dy) => steps(up[0], up[1], rise).map((dz) => ({ x: from.x + dx, y: from.y + dy, up: from.up + dz }))));
  return all.sort((a, b) => far({ x: a.x - from.x, y: a.y - from.y, up: a.up - from.up }) - far({ x: b.x - from.x, y: b.y - from.y, up: b.up - from.up }));
}
