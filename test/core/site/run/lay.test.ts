import { describe, expect, it } from 'vitest';
import { upon } from '@/core/site/frames';
import { newGood } from '@/core/site/goods';
import type { Solid } from '@/core/site/kind';
import { layAgain, layFlat, rows } from '@/core/site/run/lay';

/** A table with a wall across its middle and a roof over one half. */
const table: Solid[] = [
  { part: 'top', shape: 'box', at: upon(0.8), size: [2, 1, 0.05], top: true },
  { part: 'wall', shape: 'box', at: upon(0.85), size: [0.1, 1, 0.5] },
  { part: 'roof', shape: 'box', at: upon(0.9, 0.55), size: [1, 1, 0.05] },
];
const box = (x: number, y = 0) => ({ ...newGood('box', `box-${x}`), at: upon(0.85, x, y) });

describe('a good set down on a top', () => {
  it('lies on it as it was put', () => {
    expect(layFlat(table, [], newGood('box'), { ...upon(0.87, -0.5, 0.1), yaw: 0.3 })).toEqual({ x: -0.5, y: 0.1, z: expect.closeTo(0.85, 12), yaw: 0.3 });
  });

  it('does not lie beside it, high above it, in a wall, or where there is no room under a roof', () => {
    for (const at of [upon(0.85, -1.2), upon(0.95, -0.5), upon(0.85, -0.1), upon(0.85, 0.6)]) expect(layFlat(table, [], newGood('box'), at)).toBeNull();
    expect(layFlat(table, [], newGood('blank'), upon(0.85, 0.6))).toBeNull();
  });

  it('does not lie in another one, but does beside it', () => {
    expect(layFlat(table, [box(-0.5)], newGood('box'), upon(0.85, -0.7))).toBeNull();
    expect(layFlat(table, [box(-0.5)], newGood('box'), upon(0.85, -0.5, 0.22))).not.toBeNull();
  });

  it('stays on the top that is nearest once that has moved, or is let go when there is none', () => {
    const raised = table.slice(0, 1).map((s) => ({ ...s, at: upon(1) }));
    expect(layAgain(raised, [], box(-0.5))).toEqual(upon(1.05, -0.5));
    expect(layAgain(raised, [], box(-1.4))).toBeNull();
  });

  it('finds places in rows that keep clear of each other', () => {
    const [top] = table, all = rows([top], newGood('box'));
    expect(all.length).toBe(5 * 4);
    all.forEach((at, i) => expect(layFlat([top], all.slice(0, i).map((o, k) => ({ ...newGood('box', `o${k}`), at: o })), newGood('box'), at)).toEqual(at));
  });
});
