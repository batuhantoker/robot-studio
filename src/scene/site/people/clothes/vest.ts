/** The bright vest over the shirt, open at the neck in a V, with bands round the body and over the shoulders. */
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type Follows, ease } from '../body/follow';
import { type Body, jointsOf, sizeOf } from '../body/measures';
import { cut } from '../mesh/cut';
import { even } from '../mesh/even';
import { type Field, away, onto, reach } from '../mesh/field';
import type { Sheet } from '../mesh/sheet';
import { inPart } from './folds';
import { strip } from './front';
import { BACK, FRONT, HALF, HOLE, ROUND, type Sewn, armhole } from './top';

/** How far the vest stands off the shirt, how wide its bands are, the heights of those round the body over the hem, and how far its armhole is from the sleeve (m). */
const OFF = 0.009, WIDE = 0.05, BANDS = [0.085, 0.21], INSET = 0.024;
/** The rows of the vest that lie on the edges of the bands, those that are one, and the first row over them. */
const EDGES = [2, 3, 5, 6], IS_BAND = [2, 5], FIRST = 6;

export interface VestPaints<P> {
  cloth: P;
  rim: P;
  band: P;
}

/** Places on the shirt for the points of the vest, as its rows and columns: the edges about where they belong, the rest spread between them. `heights` are those of the bands' edges. */
function places({ grid, hole }: Sewn, v: number, heights: readonly number[], zOf: (r: number, c: number) => number): [number, number][][] {
  const top = grid.length - 1, end = hole + HOLE, inHole = (r: number, c: number) => r > hole && r < end && c > FRONT && c < BACK;
  const at = grid.map((row, r) => row.map((_, c): [number, number] => [r, c])), fixed = new Set<string>();
  const fix = (r: number, c: number, to: [number, number]) => {
    at[r][c] = to;
    fixed.add(`${r} ${c}`);
  };
  for (let c = 0; c <= HALF; c++) {
    fix(0, c, [0.35, c]);
    fix(top, c, c < FRONT ? [v + (top - 0.5 - v) * (c / FRONT) ** 0.9, c * 1.04] : [top - 0.55 + 0.25 * Math.max((c - BACK) / (HALF - BACK), 0), c]);
  }
  // Its armhole lies round that of the shirt, further from it below.
  for (let i = 0; i < ROUND; i++) {
    const a = ((i - 2) * 2 * Math.PI) / ROUND, up = -Math.cos(a), r = i < 5 ? hole : i < 10 ? hole + i - 4 : i < 14 ? end : hole + ROUND - i, c = i < 5 ? BACK - i : i < 10 ? FRONT : i < 14 ? FRONT + i - 9 : BACK;
    fix(r, c, [r + (up < 0 ? 1.05 * up ** 3 : 0.95 * up), c - 0.95 * Math.sin(a)]);
  }
  EDGES.forEach((r, i) => {
    for (let c = 0; c <= HALF; c++) {
      let k = 0;
      while (k + 2 < hole && zOf(k + 1, c) < heights[i]) k++;
      fix(r, c, [k + (heights[i] - zOf(k, c)) / (zOf(k + 1, c) - zOf(k, c)), c]);
    }
  });
  // Rows go straight on from an edge to the one across: under the point of the V, and over the shoulder.
  const across = (c: number, from: number) => {
    for (let r = from + 1; r < top; r++) fix(r, c, [0, 1].map((i) => at[from][c][i] + ((at[top][c][i] - at[from][c][i]) * (r - from)) / (top - from)) as [number, number]);
  };
  for (let c = 0; c < 3; c++) across(c, FIRST);
  for (let c = FRONT; c <= BACK; c++) across(c, end);
  // Overshooting gets there in fewer rounds.
  for (let n = 0; n < 90; n++) for (let r = 1; r < top; r++) for (let c = 0; c <= HALF; c++) {
    if (fixed.has(`${r} ${c}`) || inHole(r, c)) continue;
    const p = at[r][c], l = at[r][c ? c - 1 : 1], k = at[r][c < HALF ? c + 1 : HALF - 1], to = (i: 0 | 1) => p[i] + 1.7 * ((at[r - 1][c][i] + at[r + 1][c][i] + l[i] + k[i]) / 4 - p[i]);
    at[r][c] = [to(0), c % HALF ? to(1) : c];
  }
  return at;
}

/** The armhole, further from the arm than that of the shirt: upright beside the shoulder, and so much below it under the arm. */
function around(over: Field, { rim, middle: [x, y, z] }: Sewn, s: number): Vec3[] {
  const beside = armhole(over, [x, y - INSET * s, z], s, 0.14 * s);
  return rim.map((p, i) => {
    const a = rim[(i + ROUND - 1) % ROUND], b = rim[(i + 1) % ROUND], n = away(over, p), t: Vec3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = ease((0.75 - Math.cos(((i - 2) * 2 * Math.PI) / ROUND)) / 0.6);
    const out: Vec3 = [n[1] * t[2] - n[2] * t[1], n[2] * t[0] - n[0] * t[2], n[0] * t[1] - n[1] * t[0]], d = (0.03 * s) / Math.hypot(...out);
    return onto(over, [0, 1, 2].map((k) => (p[k] + out[k] * d) * (1 - up) + beside[i][k] * up) as unknown as Vec3);
  });
}

/** How far aside the V is, from its point, 0, to the neck, 1. */
const lineOfV = (up: number): number => 1 - (1 - Math.min(Math.max(up, 0), 1)) ** 1.3;

/** Gives the armhole and the V their lines, straight as seen from ahead, and spreads what lies between. Returns the armhole's points. */
function fit<P extends string>(sheet: Sheet<P>, ids: number[][], sewn: Sewn, over: Field, s: number): number[] {
  const { hole } = sewn, top = ids.length - 1, end = hole + HOLE, sides = Array.from({ length: HOLE - 1 }, (_, r) => r + hole + 1), at = sheet.at;
  const edge = [...ids[hole].slice(FRONT, BACK + 1).reverse(), ...sides.map((r) => ids[r][FRONT]), ...ids[end].slice(FRONT, BACK + 1), ...sides.reverse().map((r) => ids[r][BACK])];
  around(over, sewn, s).forEach((p, i) => (at[edge[i]] = p));
  const [low, high] = [at[ids[top][0]], at[ids[top][FRONT]]];
  for (let c = 1; c < FRONT; c++) {
    const t = c / FRONT, o: Vec3 = [-0.012 * s, high[1] * lineOfV(t), low[2] + (high[2] - low[2]) * t];
    at[ids[top][c]] = [o[0] + reach(over, o, [1, 0, 0], 0.1 * s), o[1], o[2]];
  }
  // Under the point of the V and over the shoulder rows go straight on from one edge to the other.
  const across = (c: number, from: number) => {
    const [a, z] = [at[ids[from][c]], at[ids[top][c]]];
    for (let r = from + 1; r < top; r++) {
      const t = (r - from) / (top - from), [x, y, up] = onto(over, [a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t, a[2] + (z[2] - a[2]) * t]);
      at[ids[r][c]] = [x, c ? y : 0, up];
    }
  };
  for (let c = 0; c < 3; c++) across(c, FIRST);
  for (let c = FRONT; c <= BACK; c++) across(c, end);
  const loose = ids.slice(FIRST + 1, top).flatMap((row, r) => row.filter((id, c) => id >= 0 && c > 2 && !(r + FIRST + 1 > end && c >= FRONT && c <= BACK) && !edge.includes(id)));
  even(sheet, loose, [ids], over, 10);
  return edge;
}

/** Gives whether a place of the shirt lies under it, so far in from its edges (m). */
export function vest<P extends string>(sheet: Sheet<P>, b: Body, sewn: Sewn, follows: Follows, { cloth, rim, band }: VestPaints<P>): (p: Vec3, m: number) => boolean {
  const s = sizeOf(b), { grid, hole, field } = sewn, j = jointsOf(b), zOf = (r: number, c = 0) => sheet.at[grid[r][c]][2];
  // It lies on the shoulders and hangs from there.
  const over: Field = (x, y, z) => field(x, y, z) - (0.6 + 0.4 * ease((j.shoulder[2] - z) / (0.08 * s))) * OFF * s, end = hole + HOLE;
  const follow = (p: Vec3) => follows.top(p, -Math.min(...sewn.rim.map(([x, y, z]) => Math.hypot(x - p[0], y - p[1], z - p[2]))));
  const on = (r: number, c: number): Vec3 => {
    const i = Math.min(Math.floor(r), grid.length - 2), k = Math.min(Math.floor(c), HALF - 1), f = r - i, g = c - k;
    const corner = (a: number, d: number) => sheet.at[grid[a][d]] ?? sheet.at[grid[a][d < (FRONT + BACK) / 2 ? FRONT : BACK]];
    const p = [corner(i, k), corner(i, k + 1), corner(i + 1, k), corner(i + 1, k + 1)], w = [(1 - f) * (1 - g), (1 - f) * g, f * (1 - g), f * g];
    return [0, 1, 2].map((a) => p.reduce((sum, q, n) => sum + q[a] * w[n], 0)) as unknown as Vec3;
  };
  const put = (p: Vec3, onMiddle: boolean) => {
    const q = onto(over, p);
    return sheet.point(onMiddle ? [q[0], 0, q[2]] : q, []);
  };
  // How deep the neck is cut: down to the armholes.
  let v = grid.length - 1;
  while (v > 1 && zOf(v) > j.shoulder[2] - 0.165 * s) v--;
  const heights = BANDS.flatMap((up) => [zOf(0) + up * s, zOf(0) + up * s + WIDE]), first = sheet.at.length;
  const lattice = places(sewn, v, heights, zOf), ids = lattice.map((row, r) => row.map(([a, c], k) => (r > hole && r < end && k > FRONT && k < BACK ? -1 : put(on(a, c), k % HALF === 0))));
  const edge = fit(sheet, ids, sewn, over, s);
  for (let i = first; i < sheet.at.length; i++) sheet.follow[i] = follow(sheet.at[i]);

  const uv = (r: number, c: number) => inPart('trunk', [0.5 + lattice[r][c][1] / HALF / 2, lattice[r][c][0] / (grid.length - 1)]);
  sheet.weave(ids.slice(0, FIRST + 1), (r) => (IS_BAND.includes(r) ? band : cloth), uv);
  const from = sheet.faces.length, neck = sheet.at[ids[ids.length - 1][FRONT + 2]][1], shoulder = sheet.at[ids[end][FRONT + 2]];
  sheet.weave(ids.slice(FIRST), (r, c) => (r + FIRST >= hole && r + FIRST < end && c >= FRONT && c < BACK ? null : cloth), (r, c) => uv(r + FIRST, c));
  straps(sheet, from, [(neck + shoulder[1]) / 2, shoulder[2]], heights[3], band);
  // Its edges have a border that goes in to the shirt.
  const under = (id: number) => {
    const p = sheet.at[id], n = away(field, p), d = 0.0135 * s;
    return sheet.point([p[0] - n[0] * d, p[1] && p[1] - n[1] * d, p[2] - n[2] * d], sheet.follow[id], 0.7);
  };
  const border = (line: number[]) => sheet.weave([line.map(under), line], () => rim);
  border(ids[0]);
  border([...ids[ids.length - 1]].reverse());
  border([...edge, edge[0]]);
  const tip = sheet.at[ids[ids.length - 1][0]][2], hem = sheet.at[ids[0][0]][2], high = sheet.at[ids[ids.length - 1][FRONT]][2], nape = sheet.at[ids[ids.length - 1][HALF]][2], pit = Math.min(...edge.map((id) => sheet.at[id][2]));
  strip(sheet, over, { top: tip - 0.004, low: hem + 0.002, half: 0.0045, off: 0.0012 }, follow, rim);
  return ([x, y, z], m) => {
    if (z < hem + m || (z > pit - m && y > shoulder[1] - m)) return false;
    return x < -0.03 * s ? z < nape - m : z < tip - m || y > lineOfV((z - tip) / (high - tip)) * neck + m;
  };
}

/** The bands from the upper one round the body, at `low`, over the shoulders to the back: over the middle of the shoulder at `high` (to the left, up), closer together further down. */
function straps<P extends string>(sheet: Sheet<P>, from: number, high: readonly [number, number], low: number, paint: P): void {
  const aside = ([, y, z]: Vec3) => y - high[0] * (0.8 + 0.2 * Math.max((z - low) / (high[1] - low), 0));
  for (const side of [-1, 1]) cut(sheet, from, (p) => aside(p) - (side * WIDE) / 2);
  for (const face of sheet.faces.slice(from)) {
    const middle = face.points.reduce((sum, i) => sum + aside(sheet.at[i]) / face.points.length, 0);
    if (Math.abs(middle) < WIDE / 2) face.paint = paint;
  }
}
