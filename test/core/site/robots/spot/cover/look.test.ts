/** Where an arm could stand to go all over a part. */
import { describe, expect, it } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import { rodrigues } from '@/core/math/linear/mat3';
import { dot, sub } from '@/core/math/linear/vec';
import { layout } from '@/core/site/layout';
import { lengthOf } from '@/core/site/robots/arm/ready';
import { placesOver } from '@/core/site/robots/spot/cover/look';
import { Floor } from '@/core/site/robots/spot/floor';
import type { Place } from '@/core/site/robots/spot/look';
import { partOn } from '@/core/site/surface/held';
import type { Item } from '@/core/site/types';
import { armAt } from '../../../../../support/site/arms';
import { item, site } from '../../../../../support/site/made';

const ORIGIN = { x: 0, y: 0, yaw: 0 }, arm = armAt(ORIGIN), long = lengthOf(arm, arm.ready), HOLDER = item('holder-1', 1, 2, 0.4, { part: 'panel', length: 1, width: 0.6, lean: 60 });

/** `worth` of a place, by how far it is from one that is the best of all; `off` is how far from the part its tool is. */
function look(items: Item[] = [HOLDER], worth = (to: Place): number => 1 / (1 + Math.hypot(to.at.x - 1.6, to.at.y - 2.4, to.stand - 0.6)), bolted = true, off = 0) {
  const stage = layout(site(...items)), { patch, at } = partOn(stage, 'holder-1')!, seen: Place[] = [];
  const found = placesOver({ arm, foot: { x: 0, y: 0, wide: 0.2 }, up: 0, bolted }, { patch, at, finish: { off } }, new Floor(stage, new Map(), ORIGIN, new Set(['holder-1'])), (to) => seen.push(to), () => worth(seen.at(-1)!));
  return { ...found, seen, patch, to: { R: rodrigues([0, 0, 1], at.yaw), p: [at.x, at.y, 0] as [number, number, number] } };
}

describe('places before a part', () => {
  const { places, seen, patch, to } = look();

  it('are looked at near the best ones, not all of them', () => {
    expect(Math.hypot(places[0].at.x - 1.6, places[0].at.y - 2.4, places[0].stand - 0.6)).toBeLessThan(0.15);
    expect(seen.length).toBeLessThan(500);
    const worth = (p: Place) => -Math.round(1e6 * Math.hypot(p.at.x - 1.6, p.at.y - 2.4, p.stand - 0.6));
    expect(places.map(worth)).toEqual(places.map(worth).sort((a, b) => b - a));
  });

  it('are before it and within reach, and each is looked at only once', () => {
    const { p, n } = patch.at(0.5, 0.5), middle = applyTransform(to, p), out = applyTransform({ ...to, p: [0, 0, 0] }, n);
    for (const { at, stand } of seen) {
      const off = sub([at.x, at.y, stand + 0.36], middle);
      expect(dot(off, out)).toBeGreaterThan(-0.01);
      expect(Math.hypot(...off)).toBeLessThan(long + 0.01);
      expect(stand).toBeLessThanOrEqual(1.2);
    }
    expect(new Set(seen.map((s) => [s.at.x, s.at.y, s.stand].map((v) => v.toFixed(3)).join())).size).toBe(seen.length);
  });

  it('are further away for a tool that keeps off it', () => {
    const middle = applyTransform(to, patch.at(0.5, 0.5).p), furthest = (off: number) => Math.max(...look([HOLDER], () => 1, true, off).seen.map(({ at, stand }) => Math.hypot(...sub([at.x, at.y, stand + 0.36], middle))));
    expect(furthest(0)).toBeLessThan(long + 0.01);
    expect(furthest(0.3)).toBeGreaterThan(long + 0.2);
    expect(furthest(0.3)).toBeLessThan(long + 0.31);
  });

  it('are on the floor for one that isn’t bolted down, and none where it gets to nothing', () => {
    const { places: low } = look([HOLDER], undefined, false);
    expect(low.length).toBeGreaterThan(3);
    expect(low.every((p) => p.stand === 0)).toBe(true);
    expect(look([HOLDER], () => 0).places).toEqual([]);
  });

  it('are not where something stands, and it is told when only those would do', () => {
    const items = [HOLDER, item('bench-1', 1.9, 2.4, 0.4, { length: 3, depth: 0.8 })], full = look(items), off = ({ at }: Place) => Math.abs((at.x - 1.9) * Math.cos(0.4) + (at.y - 2.4) * Math.sin(0.4));
    expect([Math.min(...places.map(off)) < 0.1, Math.min(...full.places.map(off)) > 0.4]).toEqual([true, true]);
    const inBench = look(items, (to) => Number(off(to) < 0.3)), nowhere = look(items, () => 0);
    expect([full, inBench, nowhere].map(({ shut, places: { length } }) => [shut, length > 0])).toEqual([[false, true], [true, false], [false, false]]);
  });
});
