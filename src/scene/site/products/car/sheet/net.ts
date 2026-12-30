/** Nets of corners laid over the car's outside between four lines, so that a panel ends exactly where its neighbour does. */
import { type Vec3, add, norm, normalize, scale, sub } from '../../../../../core/math/linear/vec';
import { onto, outOf } from '../../../../../core/site/products/car/body/cast';
import { type Stretch, piece } from '../../../../../core/site/products/car/body/path';
import { arch } from '../../../../../core/site/products/car/lines/side';

/** Corners in rows: `p[i][j]` is `i` steps along and `j` across; `n` is the way out of the sheet there. */
export interface Net {
  p: Vec3[][];
  n: Vec3[][];
}

/** A line and where it is cut into corners: at these shares of its way, of which the last is 1. */
export interface Cut {
  line: Stretch;
  at: readonly number[];
}
/** One behind the other, each beginning where the last one ends. */
export type Cuts = readonly Cut[];

export const cut = (line: Stretch, at: number | readonly number[]): Cut => ({ line, at: typeof at === 'number' ? Array.from({ length: at }, (_, i) => (i + 1) / at) : at });
/** Along a wheel arch from one angle to another. */
export const arc = (x: number, from: number, to: number, at: number | readonly number[]): Cut => cut((t) => arch(x, from + (to - from) * t), at);
/** Straight from one point to another, laid on the outside. */
export const straight = (a: Vec3, b: Vec3): Stretch => (t) => onto(add(scale(a, 1 - t), scale(b, t)));

export const mirror = ([x, y, z]: Vec3): Vec3 => [x, -y, z];
/** The same lines on the other side of the car. */
export const mirrored = (path: Cuts): Cuts => path.map(({ line, at }) => ({ line: (t) => mirror(line(t)), at }));
/** Gone the other way. */
export const back = (path: Cuts): Cuts => path.map(({ line, at }) => ({ line: piece(line, 1, 0), at: [...at.slice(0, -1).map((t) => 1 - t).reverse(), 1] })).reverse();
/** On to its mirror, for a line that ends in the car's middle. */
export const over = (path: Cuts): Cuts => [...path, ...back(mirrored(path))];

export const points = (path: Cuts): Vec3[] => [path[0].line(0), ...path.flatMap(({ line, at }) => at.map((t) => line(t)))];
/** Each step cut in two, but straight from corner to corner: for a net that is finer than the one beside it, or a slit is left between them. */
export function halved(of: Cut): Cut {
  const p = points([of]), at = [0, ...of.at];
  const line: Stretch = (t) => {
    const i = Math.max(1, at.findIndex((v) => v > t - 1e-9));
    return mix(p[i - 1], p[i], (t - at[i - 1]) / (at[i] - at[i - 1]));
  };
  return { line, at: of.at.flatMap((t, i) => [(at[i] + t) / 2, t]) };
}

/** From one line to the other, which are cut into as many corners; `start` and `end` lead across at the ends, straight without them. */
export interface Frame {
  from: Cuts;
  to: Cuts;
  start?: Cuts;
  end?: Cuts;
}

/** How far along each of these points is, 0 to 1. */
function shares(line: readonly Vec3[]): number[] {
  const far = [0];
  for (let i = 1; i < line.length; i++) far.push(far[i - 1] + norm(sub(line[i], line[i - 1])));
  return far.map((v) => v / (far.at(-1) || 1));
}

const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Between the edges each way out is evened over a few centimetres, or light ripples where many lines run together. */
const NEAR = 0.03;
const calmed = (p: Vec3[][], n: Vec3[][]): Vec3[][] => n.map((row, i) => row.map((own, j) => {
  if (!i || !j || i === n.length - 1 || j === row.length - 1) return own;
  let sum = own;
  for (let a = Math.max(0, i - 2); a <= Math.min(n.length - 1, i + 2); a++) {
    for (let b = Math.max(0, j - 2); b <= Math.min(row.length - 1, j + 2); b++) {
      if (a !== i || b !== j) sum = add(sum, scale(n[a][b], Math.exp(-((norm(sub(p[a][b], p[i][j])) / NEAR) ** 2))));
    }
  }
  return normalize(sum);
}));

/** Laid over the outside inside this frame. `across` says where it is cut if neither end does. */
export function net({ from, to, start, end }: Frame, across: number | readonly number[] = 1): Net {
  const a = points(from), b = points(to), rows = a.length - 1, ends = [start, end].map((path) => path && points(path)), whole = ends.find((line) => line);
  if (b.length !== a.length || (ends[0] && ends[1] && ends[0].length !== ends[1].length)) throw new Error(`A net between ${a.length} and ${b.length} corners, ${ends.map((l) => l?.length)} across`);
  const v = whole ? shares(whole) : [0, ...cut(from[0].line, across).at], sa = shares(a), sb = shares(b);
  const p = a.map((_, i) => v.map((w, j): Vec3 => {
    if (j === 0) return a[i];
    if (j === v.length - 1) return b[i];
    if (i === 0 && ends[0]) return ends[0][j];
    if (i === rows && ends[1]) return ends[1][j];
    const u = sa[i] + (sb[i] - sa[i]) * w, s = mix(a[0], b[0], w), e = mix(a[rows], b[rows], w);
    const more = mix(ends[0] ? sub(ends[0][j], s) : [0, 0, 0], ends[1] ? sub(ends[1][j], e) : [0, 0, 0], u);
    return onto(add(mix(a[i], b[i], w), more));
  }));
  return { p, n: calmed(p, p.map((row) => row.map(outOf))) };
}

/** As far below the outside at every corner as `deep` says for its place in the net and in the car (m). */
export const sunk = ({ p, n }: Net, deep: number | ((u: number, v: number, q: Vec3) => number)): Net => ({
  n,
  p: p.map((row, i) => row.map((q, j) => add(q, scale(n[i][j], -(typeof deep === 'number' ? deep : deep(i / (p.length - 1), j / (row.length - 1), q)))))),
});

/** Of a net only the corners from one step to another, along and across. */
export function part({ p, n }: Net, [a, b]: readonly [number, number], [c, d]: readonly [number, number]): Net {
  const only = <T>(rows: T[][]) => rows.slice(a, b + 1).map((row) => row.slice(c, d + 1));
  return { p: only(p), n: only(n) };
}
