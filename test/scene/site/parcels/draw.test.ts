import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { LETTERS } from '@/core/site/parcels/labels';
import { SIZES } from '@/core/site/parcels/sizes';
import { drawGood, lookOf } from '@/scene/site/goods/draw';
import { colorOf, outlines } from '@/scene/site/parcels/letters';

describe('a parcel', () => {
  it('is drawn as high as it is, in one draw, whatever its letter', () => {
    for (const { high } of SIZES) for (const to of LETTERS) {
      const g = drawGood({ what: 'parcel', done: [], to, size: [0.4, 0.3, high] }), { min, max } = new THREE.Box3().setFromObject(g, true);
      expect([to, min.z, max.x - min.x < 0.4032, max.y - min.y < 0.3032]).toEqual([to, expect.closeTo(0, 6), true, true]);
      expect(max.z).toBeCloseTo(high, 2);
      expect(g.children).toHaveLength(1);
    }
  });

  it('looks like another only when both go to the same place and are as high', () => {
    const look = (to: string, high: number) => lookOf({ what: 'parcel', done: [], to, size: [0.4, 0.3, high] });
    expect(new Set([look('A', 0.12), look('A', 0.12), look('B', 0.12), look('A', 0.18)]).size).toBe(3);
  });

  it('has a letter and a colour of its own for every destination, the letter within its field', () => {
    expect([new Set(LETTERS.map(colorOf)).size, new Set(LETTERS.map((l) => JSON.stringify(outlines(l, 1)))).size]).toEqual([LETTERS.length, LETTERS.length]);
    for (const letter of LETTERS) for (const [u, v] of outlines(letter, 0.6, 1, 2).flat()) expect([letter, Math.abs(u - 1) <= 0.2001, Math.abs(v - 2) <= 0.3001]).toEqual([letter, true, true]);
  });
});
