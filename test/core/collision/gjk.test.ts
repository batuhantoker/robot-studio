import { describe, expect, it } from 'vitest';
import { type Support, meet } from '@/core/collision/gjk';
import { type Mat3, matMul, matVec, rodrigues, transpose } from '@/core/math/linear/mat3';
import { type Vec3, add, cross, dot, norm, normalize, sub } from '@/core/math/linear/vec';
import { rng } from '@/core/math/random/rng';

interface Box { R: Mat3; p: Vec3; half: Vec3 }

const box = ({ R, p, half }: Box): Support => (d) => add(p, matVec(R, matVec(transpose(R), d).map((v, i) => (v < 0 ? -half[i] : half[i])) as Vec3));
const axes = ({ R }: Box): Vec3[] => [0, 1, 2].map((i) => [R[i], R[3 + i], R[6 + i]]);

/** How far two boxes are apart along the axis that parts them best, below 0 where none does. */
function gap(a: Box, b: Box): number {
  const [u, v] = [axes(a), axes(b)], all = [...u, ...v, ...u.flatMap((x) => v.map((y) => cross(x, y)))].filter((n) => norm(n) > 1e-6).map(normalize);
  const half = (o: Box, n: Vec3) => axes(o).reduce((sum, x, i) => sum + Math.abs(dot(x, n)) * o.half[i], 0);
  return Math.max(...all.map((n) => Math.abs(dot(n, sub(a.p, b.p))) - half(a, n) - half(b, n)));
}

describe('two convex shapes', () => {
  it('meet where no axis parts them, for boxes turned any way', () => {
    const rand = rng(7), some = (far: number): Vec3 => [0, 1, 2].map(() => (rand() * 2 - 1) * far) as Vec3;
    const any = (far: number): Box => ({ R: matMul(rodrigues([0, 0, 1], rand() * 6), rodrigues(normalize(some(1)), rand() * 6)), p: some(far), half: [0.02 + rand(), 0.02 + rand() * 0.5, 0.02 + rand() * 0.2] });
    let met = 0;
    for (let i = 0; i < 4000; i++) {
      const a = any(0), b = any(0.8), d = gap(a, b);
      if (Math.abs(d) < 1e-6) continue;
      expect(meet(box(a), box(b), sub(b.p, a.p))).toBe(d < 0);
      met += Number(d < 0);
    }
    expect(met).toBeGreaterThan(800);
    expect(met).toBeLessThan(3200);
  });

  it('meet with one inside the other, or in the same place', () => {
    const one: Box = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0], half: [1, 1, 1] }, small = { ...one, half: [0.1, 0.1, 0.1] as Vec3 };
    expect([meet(box(one), box(small), [1, 0, 0]), meet(box(small), box(one), [0, 0, 1]), meet(box(one), box(one), [0, 0, 0])]).toEqual([true, true, true]);
  });
});
