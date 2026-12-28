/** The best places for a robot to go all over a part from, and what it does there. */
import { describe, expect, it } from 'vitest';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import { type Fit, type Mate, findOver } from '@/core/site/robots/spot/cover/find';
import { Floor } from '@/core/site/robots/spot/floor';
import type { Place } from '@/core/site/robots/spot/look';
import { Plant } from '@/core/site/run/plant';
import { type Covers, finishOf } from '@/core/site/surface/finishes';
import { partOn } from '@/core/site/surface/held';
import type { Work } from '@/core/site/surface/work';
import type { Item, Settings, Spot } from '@/core/site/types';
import { armAt, staffed } from '../../../../../support/site/arms';
import { item, site } from '../../../../../support/site/made';

const SAND: Covers = { does: 'sand', wide: 0.067 }, PAINT: Covers = { does: 'paint', wide: 0.064 }, PART = { part: 'panel', length: 0.9, width: 0.5, lean: 60, low: 0.6, every: 5 }, FAR: Spot = { x: 3, y: 0, yaw: Math.PI };

interface Beside {
  at: Spot;
  up: number;
  covers: Covers;
}

/** The places that are found for one with that tool, beside somebody else; `bolted` on a stand or on the floor. */
function find(covers: Covers, { set = PART, beside = [], items = [], bolted = true }: { set?: Settings; beside?: Beside[]; items?: Item[]; bolted?: boolean } = {}): { all: Fit[]; why: string } {
  const plant = new Plant(site(item('holder-1', 0, 0, 0, set), ...items)), { layout } = plant, arm = armAt(FAR, { covers }), { patch, at } = partOn(layout, 'holder-1')!, all: Fit[] = [];
  const mates = beside.map((b): Mate => ({ arm: armAt(b.at, { up: b.up, covers: b.covers }), finish: finishOf(b.covers) })), around = new Map(beside.map((b, i) => [`r${i + 2}`, { at: b.at, solids: [] }]));
  const goes = (to: Place) => { arm.base = armAt(to.at, { up: to.stand }).base; };
  const found = findOver(plant, { arm, foot: { x: 0, y: 0, wide: 0.2 }, up: 0, bolted }, { patch, at, finish: finishOf(covers), mates }, new Floor(layout, around, FAR, new Set(['holder-1'])), { at: FAR, stand: 0 }, 'Part holder', goes);
  for (;;) {
    const next = found.next();
    if (next.done) return { all, why: next.value };
    all.push(next.value);
  }
}

/** What they do there with a whole part: how much of it, and how long that takes (s). */
function does(covers: Covers, { at, stand }: Place, beside: Beside[] = []): { share: number; took: number } {
  const crew = [{ at, up: stand, covers }, ...beside], plant = staffed([item('holder-1', 0, 0, 0, PART)], ...crew.map((c) => ({ at: c.at, set: { on: 'holder-1' }, arm: { up: c.up, covers: c.covers } }))), work = () => plant.memory('holder-1') as Work;
  while (work().n < 2 && plant.time < 900) plant.advance(1 / 30);
  const past = work().last?.past ?? [];
  return { share: past.reduce((sum, d) => sum + d.share, 0) / (past.length || 1), took: plant.time };
}

describe('the best places for one that sands', () => {
  const { all } = find(SAND), [best] = all;
  /** The best of the first few, as each is tried before one is chosen. */
  const tried = (beside: Beside[]) => find(SAND, { beside }).all.slice(0, 3).map((place) => ({ place, ...does(SAND, place, beside) })).sort((a, b) => b.share - a.share || a.took - b.took)[0];

  it('are where it gets to all of the part, the quickest first', () => {
    expect(best.gets).toBeGreaterThan(0.99);
    expect(all.length).toBeGreaterThan(3);
    const share = all.map((f) => Math.round(100 * f.gets));
    expect(share).toEqual([...share].sort((a, b) => b - a));
    expect(all.filter((f) => Math.round(100 * f.gets) === share[0]).every((f) => f.takes * (1 + 0.05 * f.stand) >= best.takes * (1 + 0.05 * best.stand))).toBe(true);
    for (const [i, a] of all.entries()) for (const b of all.slice(0, i)) expect(Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y, a.stand - b.stand)).toBeGreaterThan(0.19);
  });

  it('are as good as they look', () => {
    const { share, took } = does(SAND, best);
    expect(share).toBeGreaterThan(best.gets - 0.02);
    expect(Math.abs(took - best.takes)).toBeLessThan(0.35 * best.takes);
  });

  it('beside somebody who does so too are where both get on, and are through sooner', () => {
    const beside: Beside[] = [{ at: { x: 0.6, y: -0.5, yaw: Math.PI }, up: 0.7, covers: SAND }], alone = does(SAND, best), { share, took } = tried(beside);
    expect(share).toBeGreaterThan(0.95);
    expect(took).toBeLessThan(0.95 * alone.took);
  });

  it('beside somebody who paints it are where both get to it, as far as that one leaves room', () => {
    const [{ at, stand }] = find(PAINT).all, { place, share } = tried([{ at, up: stand, covers: PAINT }]);
    expect(place.gets).toBeGreaterThan(0.7);
    expect(share).toBeGreaterThan(place.gets - 0.06);
  });
});

it('there is none where the arm is too short, or there is no room for it', () => {
  // On the floor before a part that faces up.
  expect(find(SAND, { set: { ...PART, lean: 0, low: 1.2 }, bolted: false })).toEqual({ all: [], why: 'Can’t reach Part holder' });
  const full = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => item(`bench-${i + 2 + 3 * (k + 1)}`, 0.9 * i, 2.9 * k, 0, { length: 3, depth: 0.9 })));
  expect(find(SAND, { items: full })).toEqual({ all: [], why: 'There is no room for it where it could do that' });
});

it('a robot is through with its part there without a stop', () => {
  const [best] = find(PAINT).all, plant = staffed([item('holder-1', 0, 0, 0, PART)], { at: best.at, set: { on: 'holder-1' }, arm: { up: best.stand, covers: PAINT } });
  while ((plant.memory('holder-1') as Work).n < 2 && plant.time < 300) {
    plant.advance(1 / 30);
    expect((plant.team.worker('main') as Finisher).says.state).not.toBe('blocked');
  }
  expect((plant.memory('holder-1') as Work).last!.past[0].share).toBeGreaterThan(best.gets - 0.03);
});
