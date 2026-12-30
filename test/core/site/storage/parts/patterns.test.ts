import { describe, expect, it } from 'vitest';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng, uniform } from '@/core/math/random/rng';
import { looseIds } from '@/core/site/loose/all';
import { LARGEST, LEAST } from '@/core/site/loose/make';
import { GOODS } from '@/core/site/loose/ready';
import { PALLET } from '@/core/site/storage/parts/deck';
import { type Pattern, patternOf } from '@/core/site/storage/parts/patterns';
import { ownGood } from '../../../../support/site/made';

const next = rng(20), cm = (v: number): number => +v.toFixed(2);
/** Any size at all, half of them so small that hands go in between. */
const ANY = Array.from({ length: 60 }, (_, i): Vec3 => {
  const [l, w, h] = [0, 1, 2].map((k) => cm(uniform(next, LEAST[k], i % 2 ? LARGEST[k] : 0.5 * LARGEST[k])));
  return [l, w, h];
});
const lies = (size: Vec3): Pattern => patternOf(ownGood({ like: 'tote', size }));

/** Half of what a good takes up along the pallet and across it, turned by quarters. */
const half = ([l, w]: Vec3, yaw: number): [number, number] => (Math.abs(Math.sin(yaw)) > 0.5 ? [w / 2, l / 2] : [l / 2, w / 2]);

describe('a layer of goods of any size on a pallet', () => {
  it('stays on it but for a centimetre, with none over the other', () => {
    for (const size of ANY) for (const layer of lies(size).layers) {
      const boxes = layer.map(([u, v, yaw]) => { const [a, b] = half(size, yaw); return { u, v, a, b }; });
      expect(boxes.length, `${size}`).toBeGreaterThan(0);
      for (const { u, v, a, b } of boxes) expect([Math.abs(u) + a <= PALLET.long / 2 + 0.0111, Math.abs(v) + b <= PALLET.wide / 2 + 0.0111], `${size}`).toEqual([true, true]);
      for (const [i, p] of boxes.entries()) for (const q of boxes.slice(0, i)) expect(Math.max(Math.abs(p.u - q.u) - p.a - q.a, Math.abs(p.v - q.v) - p.b - q.b), `${size}`).toBeGreaterThan(0.002);
    }
  });

  it('is as full as what is known to fit: containers, cartons and boxes of the usual sizes', () => {
    const many = (...size: Vec3) => lies(size).layers.map((layer) => layer.length);
    // Euro containers divide a pallet up without a rest.
    expect([many(0.6, 0.4, 0.3), many(0.4, 0.3, 0.2), many(0.3, 0.2, 0.15), many(0.6, 0.2, 0.2), many(0.15, 0.15, 0.1)]).toEqual([[4], [8], [16], [8], [40]]);
    // One way round or the other: whatever gets more of them on.
    expect(many(0.16, 0.25, 0.2)).toEqual([23, 23]);
    // Where some lie across, the next layer is turned round.
    expect(many(0.5, 0.3, 0.2)).toEqual([6, 6]);
    const [one, other] = lies([0.5, 0.3, 0.2]).layers;
    expect(other).toEqual(one.map(([u, v, yaw]) => [0 - u, 0 - v, yaw]));
  });

  it('is only one, with room for fingers, where they are small', () => {
    const { layers: [layer], once } = lies([0.08, 0.08, 0.1]), across = [...new Set(layer.map(([, v]) => cm(v)))].sort((a, b) => a - b);
    expect([once, lies([0.3, 0.14, 0.2]).once, lies([0.3, 0.15, 0.2]).once]).toEqual([true, true, undefined]);
    expect(across[1] - across[0] - 0.08).toBeGreaterThan(0.05);
  });

  it('is that of what it is like where it is as large', () => {
    for (const like of looseIds()) expect(patternOf(ownGood({ like, name: 'Other', size: [...GOODS[like].size] as Vec3 })) === patternOf(like)).toBe(true);
    expect([lies([0.5, 0.4, 0.3]).turn, patternOf(ownGood({ like: 'carton', name: 'Other' })).turn]).toEqual([0, 0.008]);
  });
});
