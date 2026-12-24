import { describe, expect, it } from 'vitest';
import { extremes } from '@/core/collision/pieces/quickhull';
import { rng, uniform } from '@/core/math/random/rng';

type Rng = () => number;

const direction = (next: Rng) => {
  const z = uniform(next, -1, 1), a = uniform(next, 0, 2 * Math.PI), r = Math.sqrt(1 - z * z);
  return [r * Math.cos(a), r * Math.sin(a), z];
};
const reach = (points: ArrayLike<number>, [x, y, z]: number[]) => {
  let far = -Infinity;
  for (let i = 0; i < points.length; i += 3) far = Math.max(far, x * points[i] + y * points[i + 1] + z * points[i + 2]);
  return far;
};
const triples = (points: ArrayLike<number>) => Array.from({ length: points.length / 3 }, (_, i) => [points[3 * i], points[3 * i + 1], points[3 * i + 2]].join());
const cloud = (n: number, point: (next: Rng) => number[], seed = 3) => {
  const next = rng(seed);
  return Float32Array.from(Array.from({ length: n }, () => point(next)).flat());
};
const ball = (size: number[], solid = false) => (next: Rng) => {
  const deep = solid ? Math.cbrt(next()) : 1;
  return direction(next).map((v, k) => v * size[k] * deep);
};
/** The same cloud turned some way or other. */
function turned(points: Float32Array, seed: number): Float32Array {
  const next = rng(seed), u = direction(next), h = direction(next), d = u[0] * h[0] + u[1] * h[1] + u[2] * h[2], long = Math.sqrt(1 - d * d);
  const v = h.map((x, k) => (x - d * u[k]) / long), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  return points.map((_, i) => { const o = i - (i % 3), k = i % 3; return u[k] * points[o] + v[k] * points[o + 1] + w[k] * points[o + 2]; });
}
/** How far (m) the kept points fall short of the cloud in any direction. */
function short(points: ArrayLike<number>, kept: ArrayLike<number>) {
  const next = rng(8);
  return Math.max(...Array.from({ length: 500 }, () => {
    const d = direction(next);
    return reach(points, d) - reach(kept, d);
  }));
}
/** The least width (m) in any direction. */
function width(points: ArrayLike<number>) {
  const next = rng(4);
  return Math.min(...Array.from({ length: 2000 }, () => {
    const d = direction(next);
    return reach(points, d) + reach(points, d.map((v) => -v));
  }));
}

describe('the points of a cloud that make its hull', () => {
  it('are the corners of a box, whatever is inside or on its faces', () => {
    const corners = [-1, 1].flatMap((x) => [-2, 2].flatMap((y) => [-3, 3].map((z) => [x, y, z])));
    const grid = Array.from({ length: 11 }, (_, i) => i / 5 - 1);
    const all = [...grid.flatMap((x) => grid.flatMap((y) => grid.map((z) => [x, 2 * y, 3 * z]))), ...corners];
    expect(new Set(triples(extremes(Float32Array.from(all.flat()), 0.001)))).toEqual(new Set(corners.map((c) => c.join())));
  });

  it.each([
    ['a ball', ball([0.2, 0.2, 0.2])],
    ['a solid ball', ball([0.2, 0.2, 0.2], true)],
    ['a long rod', ball([0.6, 0.006, 0.012])],
    ['a drum with flat ends', (next: Rng) => { const a = uniform(next, 0, 7); return [0.1 * Math.cos(a), 0.1 * Math.sin(a), next() < 0.5 ? 0 : 0.1]; }],
    ['a plate', (next: Rng) => [uniform(next, 0, 0.3), uniform(next, 0, 0.2), next() < 0.5 ? 0 : 0.004]],
    ['a sheet', (next: Rng) => [uniform(next, 0, 0.3), uniform(next, 0, 0.2), next() < 0.5 ? 0 : 0.0006]],
  ])('keep %s to a millimetre at any angle, and never add to it', (_, point) => {
    for (let seed = 1; seed < 9; seed++) {
      const points = turned(cloud(3000, point, seed), seed), kept = extremes(points, 0.0005), own = new Set(triples(points));
      expect(triples(kept).every((p) => own.has(p))).toBe(true);
      expect(short(points, kept)).toBeLessThan(0.001);
    }
  });

  it('are the whole hull when nothing may be left out, and fewer the more may', () => {
    const points = cloud(3000, ball([0.05, 0.05, 0.05])), corners = [0, 0.0001, 0.0005, 0.002].map((out) => extremes(points, out).length / 3);
    expect(short(points, extremes(points, 0))).toBeLessThan(1e-5);
    expect(corners).toEqual([...corners].sort((a, b) => b - a));
    expect(corners[0]).toBeGreaterThan(2900);
    expect(corners[2]).toBeLessThan(500);
  });

  it.each([
    ['a flat cloud', cloud(50, (next) => [next(), next(), 0])],
    ['a tilted one', cloud(50, (next) => { const x = next(); return [x, next(), x]; })],
    ['one that is not quite flat', cloud(50, (next) => [next(), next(), 1e-6 * next()])],
    ['a line', cloud(50, (next) => { const x = next(); return [x, 2 * x, 0]; })],
    ['a point', cloud(3, () => [0.1, 0.2, 0.3])],
  ])('give %s some thickness, so that it has an inside', (_, points) => {
    const kept = extremes(points, 0.0005);
    expect(short(points, kept)).toBeLessThan(0.0005);
    expect(short(kept, points)).toBeLessThan(0.0005);
    expect(width(kept)).toBeGreaterThan(0.0004);
  });

  it('are none without points', () => {
    expect(extremes(new Float32Array(), 0.0005)).toHaveLength(0);
  });
});
