import { expect, it } from 'vitest';
import { GOODS, type LooseId } from '@/core/site/loose/ready';
import { cut } from '@/core/site/machines/inspection/look';
import { ownGood } from '../../../../support/site/made';

const lies = (side = 0, turn = 0) => ({ side, turn }), good = (what: LooseId) => ({ what, size: [...GOODS[what].size] as [number, number, number] });

it('runs over a part from edge to edge, wherever and however it lies', () => {
  expect(cut(good('carton'), lies(0.05), 0.1)).toEqual([0.05 - 0.2, 0.05 + 0.2]);
  expect(cut(good('carton'), lies(0, Math.PI / 2), 0.1)!.map((v) => +v.toFixed(9))).toEqual([-0.25, 0.25]);
  // Over the corner of one that lies askew it is short, and it never leaves the part.
  const [from, to] = cut(good('carton'), lies(0, Math.PI / 4), 0.3)!, half = Math.SQRT1_2;
  for (const y of [from, to]) {
    const [u, v] = [(0.3 + y) * half, (y - 0.3) * half];
    expect([Math.abs(u) < 0.25 + 1e-9, Math.abs(v) < 0.2 + 1e-9]).toEqual([true, true]);
  }
  expect(to - from).toBeLessThan(0.1);
});

it('misses what is not under it', () => {
  expect(cut(good('carton'), lies(), 0.26)).toBeNull();
  expect(cut(good('bar'), lies(), 0.028)).toBeNull();
  const [from, to] = cut(good('bar'), lies(0.1), 0.02)!;
  expect(Math.hypot(0.02, (to - from) / 2)).toBeCloseTo(0.027, 9);
  expect((from + to) / 2).toBeCloseTo(0.1, 9);
  // A pail of the stage's own is as round.
  const [right, left] = cut({ what: ownGood({ like: 'bar', name: 'Pail', size: [0.3, 0.3, 0.2] }), size: [0.3, 0.3, 0.2] }, lies(), 0.12)!;
  expect([right, left].map((v) => +v.toFixed(9))).toEqual([-0.09, 0.09]);
});
