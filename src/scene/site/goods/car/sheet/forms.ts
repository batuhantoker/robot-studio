/** Shapes that are no part of the car's outside: pressed floors, beams along a line, and what is turned round an axis. */
import { type Vec3, add, cross, dot, normalize, scale, sub } from '../../../../../core/math/linear/vec';
import type { Sheet } from './sheet';

/** 0 to 1 in equal steps. */
export const even = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => i / n);

/** A sheet given by a rule, seen from the side `up` is on; its slopes are felt from the rule. */
export function pressed(s: Sheet, at: (u: number, v: number) => Vec3, us: readonly number[], vs: readonly number[], up: (u: number, v: number) => Vec3, shade: number | ((u: number, v: number) => number) = 1): Sheet {
  const d = 1e-3, rows = us.map((u) => vs.map((v) => {
    const along = sub(at(Math.min(1, u + d), v), at(Math.max(0, u - d), v)), aside = sub(at(u, Math.min(1, v + d)), at(u, Math.max(0, v - d))), n = normalize(cross(along, aside));
    return s.corner(at(u, v), dot(n, up(u, v)) < 0 ? scale(n, -1) : n, typeof shade === 'number' ? shade : shade(u, v));
  }));
  for (let i = 1; i < rows.length; i++) s.strip(rows[i - 1], rows[i]);
  return s;
}

/** From one line of points to the next with an edge at each; seen from where `eye` is, from both sides, or only from behind. */
export function folds(s: Sheet, lines: readonly (readonly Vec3[])[], eye: Vec3, shades: number | readonly number[] = 1, both: boolean | 'behind' = false): Sheet {
  for (let k = 1; k < lines.length; k++) {
    const [a, b] = [lines[k - 1], lines[k]], shade = typeof shades === 'number' ? shades : shades[k - 1];
    const out = a.map((p, i): Vec3 => {
      const n = normalize(cross(sub(a[Math.min(a.length - 1, i + 1)], a[Math.max(0, i - 1)]), sub(b[i], p)));
      return dot(n, sub(eye, p)) < 0 ? scale(n, -1) : n;
    });
    for (const way of both === 'behind' ? [-1] : both ? [1, -1] : [1]) s.strip(a.map((p, i) => s.corner(p, scale(out[i], way), shade)), b.map((p, i) => s.corner(p, scale(out[i], way), shade)));
  }
  return s;
}

/** A square beam along points, `wide` to its sides and `high` up; its ends are shut. */
export function beam(s: Sheet, points: readonly Vec3[], wide: number | readonly number[], high: number | readonly number[], shade = 1, up: Vec3 = [0, 0, 1]): Sheet {
  const of = (v: number | readonly number[], i: number) => (typeof v === 'number' ? v : v[i]);
  const rings = points.map((p, i) => {
    const way = normalize(sub(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)])), side = normalize(cross(up, way)), top = normalize(cross(way, side)), [w, h] = [of(wide, i) / 2, of(high, i) / 2];
    return { way, side, top, at: ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).map(([a, b]) => add(p, add(scale(side, a * w), scale(top, b * h)))) };
  });
  for (let k = 0; k < 4; k++) {
    const out = ({ side, top }: (typeof rings)[0]): Vec3 => [top, scale(side, -1), scale(top, -1), side][k], j = (k + 1) % 4;
    s.strip(rings.map((r) => s.corner(r.at[k], out(r), shade)), rings.map((r) => s.corner(r.at[j], out(r), shade)));
  }
  for (const [r, way] of [[rings[0], -1], [rings.at(-1)!, 1]] as const) {
    const [a, b, c, d] = r.at.map((p) => s.corner(p, scale(r.way, way), shade));
    s.tri(a, b, c);
    s.tri(a, c, d);
  }
  return s;
}

export interface Turned {
  /** How far out from the axis and how far along it, one ring after the other; seen from the left of that way. */
  line: readonly (readonly [r: number, along: number, shade?: number])[];
  /** The axis, and where on it `along` is 0. */
  at: Vec3;
  axis: Vec3;
  /** From and to which angle, from straight ahead over the top for an axis to the left (rad). */
  from?: number;
  to?: number;
  sides: number;
  /** Round where it bends, or with edges. */
  sharp?: boolean;
  inside?: boolean;
}

/** Turned round an axis, whole or in part: drums, domes, wheels and the houses they run in. */
export function turned(s: Sheet, { line, at, axis, from = 0, to = 2 * Math.PI, sides, sharp = false, inside = false }: Turned): Sheet {
  const a: Vec3 = Math.abs(axis[1]) > 0.5 ? [1, 0, 0] : [1, 0, 0], b = normalize(cross(a, axis)), up = scale(b, b[2] < 0 || (b[2] === 0 && b[1] < 0) ? -1 : 1);
  const point = (r: number, y: number, t: number): Vec3 => add(at, add(scale(axis, y), add(scale(a, r * Math.cos(t)), scale(up, r * Math.sin(t)))));
  const out = (i: number, j: number, t: number): Vec3 => {
    const [r0, y0] = line[i], [r1, y1] = line[j], l = Math.hypot(r1 - r0, y1 - y0) || 1, dr = (y1 - y0) / l, dy = -(r1 - r0) / l, sign = inside ? -1 : 1;
    return scale(add(scale(add(scale(a, Math.cos(t)), scale(up, Math.sin(t))), dr), scale(axis, dy)), sign);
  };
  const ts = even(sides).map((u) => from + (to - from) * u);
  for (let i = 1; i < line.length; i++) {
    const ring = (k: number) => ts.map((t) => {
      const near = out(i - 1, i, t), other = sharp ? near : k === i ? (i + 1 < line.length ? out(i, i + 1, t) : near) : i > 1 ? out(i - 2, i - 1, t) : near;
      return s.corner(point(line[k][0], line[k][1], t), normalize(add(near, other)), line[k][2] ?? 1);
    });
    s.strip(ring(i - 1), ring(i));
  }
  return s;
}
