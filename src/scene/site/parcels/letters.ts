/** Big plain letters as flat shapes, and the colour each destination has: on the labels of parcels and over the exits they go to. */
import { type Pieces, patch } from '../goods/pieces';

type Point = readonly [u: number, v: number];

/** The middle line of each stroke, in a field four wide and six high. */
const STROKES: Record<string, readonly (readonly Point[])[]> = {
  A: [[[0.6, 0.15], [1.55, 5.4], [2.45, 5.4], [3.4, 0.15]], [[0.9, 1.75], [3.1, 1.75]]],
  B: [[[0.6, 0], [0.6, 5.4], [2.5, 5.4], [3.2, 4.7], [3.2, 3.8], [2.5, 3.1], [0.6, 3.1]], [[2.3, 3.1], [2.7, 3.1], [3.4, 2.4], [3.4, 1.3], [2.7, 0.6], [0, 0.6]]],
  C: [[[3.4, 4], [3.4, 4.6], [2.6, 5.4], [1.4, 5.4], [0.6, 4.6], [0.6, 1.4], [1.4, 0.6], [2.6, 0.6], [3.4, 1.4], [3.4, 2]]],
  D: [[[0.6, 0], [0.6, 5.4], [2.3, 5.4], [3.4, 4.3], [3.4, 1.7], [2.3, 0.6], [0, 0.6]]],
  E: [[[3.6, 5.4], [0.6, 5.4], [0.6, 0.6], [3.6, 0.6]], [[0.6, 3.05], [3.2, 3.05]]],
  F: [[[3.6, 5.4], [0.6, 5.4], [0.6, 0]], [[0.6, 2.9], [3.2, 2.9]]],
  G: [[[3.4, 4.1], [3.4, 4.6], [2.6, 5.4], [1.4, 5.4], [0.6, 4.6], [0.6, 1.4], [1.4, 0.6], [2.7, 0.6], [3.4, 1.3], [3.4, 2.8], [2, 2.8]]],
  H: [[[0.6, 0], [0.6, 6]], [[3.4, 0], [3.4, 6]], [[0.6, 3], [3.4, 3]]],
  I: [[[2, 0], [2, 6]], [[0.9, 5.4], [3.1, 5.4]], [[0.9, 0.6], [3.1, 0.6]]],
  J: [[[3.2, 6], [3.2, 1.4], [2.4, 0.6], [1.4, 0.6], [0.6, 1.4], [0.6, 2.1]]],
  K: [[[0.6, 0], [0.6, 6]], [[3.4, 5.62], [1.3, 3], [3.4, 0.38]]],
  L: [[[0.6, 6], [0.6, 0.6], [3.6, 0.6]]],
};
const THICK = 1.2, WIDE = 4, HIGH = 6;

/** They can be told apart by their letter alone: the colour only helps from afar. */
const COLORS: Record<string, string> = {
  A: '#1f6fd6', B: '#e8791a', C: '#2f9a4c', D: '#cf2f3a', E: '#e5b10e', F: '#7b46b8', G: '#1a9fb0', H: '#d9559b', I: '#7d5230', J: '#4a545e', K: '#86ad1e', L: '#23407f',
};
export const colorOf = (letter: string): string => COLORS[letter] ?? '#6b737b';
export const INK = '#ffffff';

/** Both edges of a stroke at one of its points, the corners cut to a point. */
function edges(line: readonly Point[], i: number): [Point, Point] {
  const normal = (a: Point, b: Point): Point => { const [x, y] = [b[0] - a[0], b[1] - a[1]], l = Math.hypot(x, y); return [-y / l, x / l]; };
  const [u, v] = line[i], n = i ? normal(line[i - 1], line[i]) : normal(line[0], line[1]), m = i < line.length - 1 ? normal(line[i], line[i + 1]) : n;
  const by = THICK / 2 / (1 + n[0] * m[0] + n[1] * m[1]), [x, y] = [(n[0] + m[0]) * by, (n[1] + m[1]) * by];
  return [[u + x, v + y], [u - x, v - y]];
}

/** A letter so high, its middle at `u` and `v`: outlines that lie side by side. */
export function outlines(letter: string, high: number, u = 0, v = 0): [number, number][][] {
  const k = high / HIGH, to = ([x, y]: Point): [number, number] => [u + (x - WIDE / 2) * k, v + (y - HIGH / 2) * k];
  return (STROKES[letter] ?? []).flatMap((line) => line.slice(1).map((_, i) => {
    const [a, b] = edges(line, i), [c, d] = edges(line, i + 1);
    return [b, d, c, a].map(to);
  }));
}

/** A sign with a letter in its colour, to be read from both sides of the plate it is on: `x` is where that is, and how thick. */
export function sign(p: Pieces, letter: string, [wide, high]: readonly [number, number], { x, y, z, thick }: { x: number; y: number; z: number; thick: number }): void {
  for (const side of ['x', '-x'] as const) {
    const at = [x + (side === 'x' ? thick / 2 : -thick / 2), y, z] as const, over = [at[0] + (side === 'x' ? 5e-4 : -5e-4), y, z] as const;
    p.sheet(side, patch(wide, high), colorOf(letter), [...at]);
    for (const o of outlines(letter, 0.72 * high)) p.sheet(side, o, INK, [...over]);
  }
}
