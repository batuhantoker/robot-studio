import { describe, expect, it } from 'vitest';
import { LINE, round } from '@/core/site/building/lane';
import { kindOf, made } from '@/core/site/kinds';
import { covers } from '@/core/site/solids';
import type { Path } from '@/core/site/types';

const solids = (kind: string, set = {}, path?: Path) => { const k = kindOf(kind)!; return k.solids(made(k, { set, path })); };

describe('marks on the floor', () => {
  it('are only marks, which nobody meets', () => {
    for (const s of [...solids('lane'), ...solids('area'), ...solids('area', { hatched: true })]) {
      expect([s.mark, s.at.z, s.size[2] < 0.01, s.moves, s.top]).toEqual([true, 0, true, undefined, undefined]);
    }
  });

  it('can be clicked all along a way with corners, lines included', () => {
    const path: Path = [[0, 0], [4, 0], [4, 3], [7, 6]], all = solids('lane', { width: 1.2 }, path), on = (x: number, y: number) => all.some((s) => covers(s, x, y));
    expect(all.length).toBe(3);
    expect([on(2, 0.6 + LINE / 2), on(4.5, 2), on(5.5, 4.5), on(2, 1), on(6, 1)]).toEqual([true, true, true, false, false]);
  });

  it('close where a way leads back to its start', () => {
    const open: Path = [[0, 0], [3, 0], [3, 3], [0, 3]];
    expect([round(open).closed, round([...open, [0.1, 0]]), round([[0, 0], [2, 0], [0, 0]]).closed]).toEqual([false, { closed: true, corners: [...open, [0, 0]] }, false]);
  });
});
