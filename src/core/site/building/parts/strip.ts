/** Stretches along a line on the floor: what is left of them, and where a box lies in the strip along it. */
import { flat, into, out } from '../../frames';
import type { Spot } from '../../types';

/** From and to along a line (m). */
export type Span = readonly [from: number, to: number];

/** What is shorter is left out (m). */
const SLIVER = 0.02;

/** What is left of some stretches without another. */
export const less = (spans: readonly Span[], [a, b]: Span): Span[] =>
  spans.flatMap(([from, to]): Span[] => (b <= from || a >= to ? [[from, to]] : ([[from, a], [b, to]] as const).filter(([p, q]) => q - p > SLIVER)));

/** Where a box `long` and `wide` round `at` lies in the strip that goes `edge` to both sides of `line`. */
export function within(line: Spot, edge: number, at: Spot, long: number, wide: number): Span | null {
  const box = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => into(line, out(at, flat((i * long) / 2, (j * wide) / 2))));
  const hits = box.flatMap((p, i) => {
    const q = box[(i + 1) % 4], over = [-edge, edge].filter((y) => (p.y - y) * (q.y - y) < 0).map((y) => p.x + ((q.x - p.x) * (y - p.y)) / (q.y - p.y));
    return Math.abs(p.y) < edge ? [p.x, ...over] : over;
  });
  return hits.length ? [Math.min(...hits), Math.max(...hits)] : null;
}
