/** The surface of a part where it is held. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Vec3, add, dot, norm, scale, sub } from '@/core/math/linear/vec';
import { DOT, countOf, isUnder, patchOf } from '@/core/site/surface/patch';
import { SHAPES, type ShapeId } from '@/core/site/surface/shapes';

const FLAT = { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0] as Vec3 }, TURNED = { R: rodrigues([1, 2, 3].map((v) => v / Math.sqrt(14)) as Vec3, 0.8), p: [1, -2, 0.5] as Vec3 };
const PARTS = Object.keys(SHAPES) as ShapeId[];
const dotAt = ({ dots }: { dots: Float64Array }, i: number): Vec3 => [dots[3 * i], dots[3 * i + 1], dots[3 * i + 2]];

describe.each(PARTS)('a %s', (id) => {
  const patch = patchOf(id, 1.3, 0.9, FLAT);

  it('has a way out everywhere that is square to it and never points down', () => {
    for (const [u, v] of [[0, 0], [0.5, 0], [1, 1], [0.3, 0.7], [0.9, 0.1]]) {
      const { p, n } = patch.at(u, v), h = 1e-3, along = sub(patch.at(u + h, v).p, patch.at(u - h, v).p), across = sub(patch.at(u, v + h).p, patch.at(u, v - h).p);
      expect(norm(n)).toBeCloseTo(1, 9);
      expect(n[2]).toBeGreaterThan(0.5);
      expect(Math.abs(dot(n, along)) / norm(along)).toBeLessThan(5e-3);
      expect(Math.abs(dot(n, across)) / norm(across)).toBeLessThan(5e-3);
      expect(p.every(Number.isFinite)).toBe(true);
    }
  });

  it('is full of dots, none further from the next than they should be', () => {
    const { along, across } = patch;
    expect(patch.dots).toHaveLength(3 * countOf(patch));
    for (let j = 0; j < across; j++) for (let i = 0; i < along; i++) {
      const at = i + j * along, here = dotAt(patch, at);
      if (i) expect(norm(sub(here, dotAt(patch, at - 1)))).toBeLessThan(1.1 * DOT);
      if (j) expect(norm(sub(here, dotAt(patch, at - along)))).toBeLessThan(1.1 * DOT);
    }
  });

  it('goes on straight past its edges', () => {
    const [a, b, c] = [0, -0.05, -0.1].map((u) => patch.at(u, 0.4));
    expect(norm(sub(sub(b.p, a.p), sub(c.p, b.p)))).toBeLessThan(1e-9);
    expect(norm(sub(a.p, b.p))).toBeGreaterThan(0.04);
    expect(b.n).toEqual(a.n);
  });

  it('is the same wherever it is held', () => {
    const there = patchOf(id, 1.3, 0.9, TURNED), { R, p } = TURNED, [a, b] = [patch.at(0.2, 0.8), there.at(0.2, 0.8)], turn = (v: Vec3) => [0, 1, 2].map((i) => R[3 * i] * v[0] + R[3 * i + 1] * v[1] + R[3 * i + 2] * v[2]) as Vec3;
    expect(norm(sub(b.p, add(turn(a.p), p)))).toBeLessThan(1e-9);
    expect(norm(sub(b.n, turn(a.n)))).toBeLessThan(1e-9);
    expect([there.long, there.wide, there.along, there.across]).toEqual([patch.long, patch.wide, patch.along, patch.across]);
  });

  it('has a tool under it that is behind it, and not one before it, far behind it or past its edge', () => {
    const { p, n } = patch.at(0.4, 0.5), from = (d: number) => isUnder(patch, add(p, scale(n, d)), 0.05);
    expect([0.2, 0.005, -0.005, -0.03, -0.2, -0.6].map(from)).toEqual([false, false, false, true, true, false]);
    const { p: end, n: out } = patch.at(-0.15, 0.5), past = add(end, scale(out, -0.03));
    expect([0.05, 0.25].map((around) => isUnder(patch, past, around))).toEqual([false, true]);
  });
});
