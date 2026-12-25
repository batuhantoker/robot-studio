/** Rounded shapes as fields: how far a point is outside them (m), negative inside. They blend where they meet. */
import type { Vec3 } from '../../../../core/math/linear/vec';

export type Field = (x: number, y: number, z: number) => number;

/** One cross-section of a loft: its place along the axis, its middle (ahead, to the left), its half-widths and how square it is. */
export type Ring = readonly [at: number, u: number, v: number, front: number, back: number, left: number, right: number, square: number];

export interface Frame {
  from: Vec3;
  ahead: Vec3;
  left: Vec3;
  along: Vec3;
}

const UPRIGHT: Frame = { from: [0, 0, 0], ahead: [1, 0, 0], left: [0, 1, 0], along: [0, 0, 1] };
const SAMPLES = 96;

/** A smooth curve through points, read at any place; it stays level past its ends. A `steady` one turns only at its points and never swings past them. */
export function through(at: readonly number[], v: readonly number[], steady = false): (t: number) => number {
  const n = at.length;
  const slope = at.map((_, i) => {
    if (i === 0 || i === n - 1) return i ? (v[i] - v[i - 1]) / (at[i] - at[i - 1]) : (v[1] - v[0]) / (at[1] - at[0]);
    const a = at[i] - at[i - 1], b = at[i + 1] - at[i], before = (v[i] - v[i - 1]) / a, after = (v[i + 1] - v[i]) / b;
    if (steady) return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
    return (((v[i] - v[i - 1]) / a) * b + ((v[i + 1] - v[i]) / b) * a) / (a + b);
  });
  return (t) => {
    if (t <= at[0]) return v[0];
    if (t >= at[n - 1]) return v[n - 1];
    let i = 0;
    while (t > at[i + 1]) i++;
    const h = at[i + 1] - at[i], s = (t - at[i]) / h, s2 = s * s, s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v[i] + (s3 - 2 * s2 + s) * h * slope[i] + (3 * s2 - 2 * s3) * v[i + 1] + (s3 - s2) * h * slope[i + 1];
  };
}

/** A body drawn through its cross-sections, each with its own four half-widths. */
export function loft(rings: readonly Ring[], { from: o, ahead: a, left: l, along: w }: Frame = UPRIGHT): Field {
  const first = rings[0][0], span = rings[rings.length - 1][0] - first;
  const at = rings.map((r) => r[0]), table = new Float64Array((SAMPLES + 1) * 7);
  for (let c = 0; c < 7; c++) {
    const curve = through(at, rings.map((r) => r[c + 1]));
    for (let i = 0; i <= SAMPLES; i++) table[i * 7 + c] = curve(first + (span * i) / SAMPLES);
  }
  return (x, y, z) => {
    const px = x - o[0], py = y - o[1], pz = z - o[2];
    const t = px * w[0] + py * w[1] + pz * w[2] - first, s = Math.min(Math.max(t / span, 0), 1) * SAMPLES;
    const i = Math.min(Math.floor(s), SAMPLES - 1), f = s - i, k = i * 7, read = (c: number) => table[k + c] + f * (table[k + 7 + c] - table[k + c]);
    const u = px * a[0] + py * a[1] + pz * a[2] - read(0), v = px * l[0] + py * l[1] + pz * l[2] - read(1), r = Math.hypot(u, v), n = read(6);
    const wide = (Math.abs(u) / read(u > 0 ? 2 : 3)) ** n + (Math.abs(v) / read(v > 0 ? 4 : 5)) ** n;
    const side = r < 1e-9 ? -read(4) : r * (1 - wide ** (-1 / n)), past = Math.max(t - span, -t);
    return past <= 0 ? side : side <= 0 ? past : Math.hypot(side, past);
  };
}

export const ball = ([a, b, c]: Vec3, r: number): Field => (x, y, z) => Math.hypot(x - a, y - b, z - c) - r;

/** An ellipsoid. */
export const egg = ([a, b, c]: Vec3, [i, j, k]: Vec3): Field => (x, y, z) => {
  const u = (x - a) / i, v = (y - b) / j, w = (z - c) / k, far = Math.hypot(u, v, w), steep = Math.hypot(u / i, v / j, w / k);
  return steep < 1e-9 ? -Math.min(i, j, k) : (far * (far - 1)) / steep;
};

/** A round rod from one point to another, as thick as `r` here and `s` there. */
export function rod([ax, ay, az]: Vec3, [bx, by, bz]: Vec3, r: number, s = r): Field {
  const dx = bx - ax, dy = by - ay, dz = bz - az, long = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / long, 0), 1);
    return Math.hypot(x - ax - t * dx, y - ay - t * dy, z - az - t * dz) - r - t * (s - r);
  };
}

/** Two distances as one, rounded within `k` of where they are the same. */
export function join(a: number, b: number, k: number): number {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
}

/** One distance with another taken away from it, the edge rounded. */
export const without = (a: number, b: number, k: number): number => -join(-a, b, k);

/** How far from `o` along `d` the surface is; `o` lies inside. */
export function reach(f: Field, o: Vec3, d: Vec3, guess = 0.08): number {
  let near = 0, far = Infinity, r = guess;
  for (let i = 0; i < 24; i++) {
    const v = f(o[0] + r * d[0], o[1] + r * d[1], o[2] + r * d[2]);
    if (Math.abs(v) < 5e-5) return r;
    if (v < 0) near = r;
    else far = r;
    const next = r - v;
    r = next > near && next < far ? next : far === Infinity ? r - 1.5 * v : (near + far) / 2;
  }
  return r;
}

/** Which way the field grows, one long. */
export function away(f: Field, [x, y, z]: Vec3): Vec3 {
  const e = 1e-3, v = f(x, y, z), a = f(x + e, y, z) - v, b = f(x, y + e, z) - v, c = f(x, y, z + e) - v, n = Math.hypot(a, b, c) || 1;
  return [a / n, b / n, c / n];
}

/** The point of the surface a point near it belongs to. */
export function onto(f: Field, p: Vec3): Vec3 {
  let q = p;
  for (let i = 0; i < 4; i++) {
    const v = f(q[0], q[1], q[2]);
    if (Math.abs(v) < 1e-4) break;
    const n = away(f, q);
    q = [q[0] - v * n[0], q[1] - v * n[1], q[2] - v * n[2]];
  }
  return q;
}
