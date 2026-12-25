import { describe, expect, it } from 'vitest';
import { type HallSet, rise } from '@/core/site/building/parts/shell';
import { type Part, cutFor } from '@/core/site/building/parts/sight';
import { kindOf, made } from '@/core/site/kinds';

const setOf = (set = {}) => made(kindOf('hall')!, { set: { length: 24, width: 14, height: 5, ...set } }).set as HallSet;
const cut = (set: HallSet, eye: readonly [number, number, number], was: ReadonlySet<Part> = new Set()) => cutFor(set, [...eye], was);

describe('what is cut away', () => {
  it('is nothing for an eye in the room, also up under the roof', () => {
    for (const type of ['workshop', 'warehouse', 'hangar']) {
      const set = setOf({ type });
      for (const x of [-11.9, 0, 11.9]) for (const y of [-6.9, 0, 6.9]) for (const z of [0.1, 1.65, set.height + rise(set, y) - 0.05]) {
        expect([type, x, y, z, [...cut(set, [x, y, z])]]).toEqual([type, x, y, z, []]);
      }
    }
  });

  it('is the walls the eye is behind, and the roof when it looks from above', () => {
    const set = setOf(), at = (x: number, y: number, z: number) => [...cut(set, [x, y, z])].sort();
    expect([at(20, 0, 1.6), at(20, -15, 1.6)]).toEqual([['front'], ['front', 'right']]);
    expect([at(20, -15, 9), at(-20, 15, 9), at(0, 0, 30)]).toEqual([['front', 'right', 'roof'], ['back', 'left', 'roof'], ['roof']]);
  });

  it('changes once at each wall while the camera goes round, and not back and forth when it trembles', () => {
    const set = setOf();
    let was = cut(set, [30, 0, 8]), changes = 0;
    for (let i = 1; i <= 2000; i++) {
      const a = (2 * Math.PI * i) / 2000 + 0.01 * Math.sin(i * 1.7), now = cut(set, [30 * Math.cos(a), 30 * Math.sin(a), 8 + 0.1 * Math.sin(i)], was);
      changes += (['back', 'left', 'front', 'right', 'roof'] as const).filter((p) => now.has(p) !== was.has(p)).length;
      was = now;
    }
    expect(changes).toBe(8);
  });
});
