/** What holds a part that robots go all over. */
import { describe, expect, it } from 'vitest';
import { type Vec3, add, cross, perpendicular, scale } from '@/core/math/linear/vec';
import { holder } from '@/core/site/machines/holder';
import type { HolderSet } from '@/core/site/machines/holder/size';
import { Plant } from '@/core/site/run/plant';
import { finishOf } from '@/core/site/surface/finishes';
import { SHAPES } from '@/core/site/surface/shapes';
import { countOf } from '@/core/site/surface/patch';
import type { Work } from '@/core/site/surface/work';
import type { Settings } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const PAD = 0.07, SAND = finishOf({ does: 'sand', wide: PAD });
const stage = (set: Settings = {}, yaw = 0): Plant => {
  const plant = new Plant({ ...site(item('holder-1', 2, 1, yaw, set)), robots: [{ key: 'main', entry: 'x', at: { x: 0, y: 0, yaw: 0 }, set: { on: 'holder-1' } }] });
  plant.team.wears = () => ({ does: 'sand', wide: 0.07 });
  return plant;
};
const part = (plant: Plant) => plant.memory('holder-1') as Work, there = (plant: Plant) => plant.layout.items.get('holder-1')!;
const patchOf = (plant: Plant) => there(plant).kind.surface!(there(plant).it);

describe('a part holder', () => {
  const sets = Object.keys(SHAPES).flatMap((id) => [0, 45, 90].flatMap((lean) => [[0.4, 0.3], [1.2, 0.8], [2.4, 1.4]].map(([length, width]) => ({ part: id, lean, length, width, low: 0.4 }))));

  it.each(sets)('has nothing where a tool on the part is, which reaches so far around: $part $length × $width, $lean°', (set) => {
    const plant = stage(set), { solids, item: { at } } = there(plant), { dots, outs } = patchOf(plant);
    for (let k = 0; k < dots.length; k += 3 * 7) {
      const p: Vec3 = [dots[k] + at.x, dots[k + 1] + at.y, dots[k + 2]], n: Vec3 = [outs[k], outs[k + 1], outs[k + 2]], side = perpendicular(n), rim = [side, cross(n, side)].flatMap((v) => [scale(v, PAD), scale(v, -PAD)]);
      const tool = [0.005, 0.05, 0.2].flatMap((off) => [[0, 0, 0] as Vec3, ...rim].map((r) => add(add(p, scale(n, off)), r)));
      for (const q of tool) expect(solids.some(({ at: { x, y, z }, size: [l, w, h] }) => Math.abs(q[0] - x) < l / 2 && Math.abs(q[1] - y) < w / 2 && q[2] > z && q[2] < z + h)).toBe(false);
    }
  });

  it('shows the part to its front, as far up and leaning as it is set', () => {
    for (const lean of [0, 30, 60, 90]) {
      const { outs, dots } = patchOf(stage({ lean, low: 0.7 })), [x, , z] = [outs[0], outs[1], outs[2]], up = (lean * Math.PI) / 180;
      expect([x, z]).toEqual([expect.closeTo(Math.sin(up), 6), expect.closeTo(Math.cos(up), 6)]);
      const low = Math.min(...Array.from({ length: dots.length / 3 }, (_, i) => dots[3 * i + 2]));
      expect(low).toBeGreaterThan(0.699);
      expect(low).toBeLessThan(0.72);
    }
  });

  it('lets a tool work on it wherever it stands, seen from the stage', () => {
    const plant = stage({}, 0.7), { p, n } = patchOf(plant).at(0.5, 0.5), c = Math.cos(0.7), s = Math.sin(0.7), on = (v: Vec3): Vec3 => [c * v[0] - s * v[1], s * v[0] + c * v[1], v[2]];
    plant.advance(1);
    const stroke = { finish: SAND, p: add(on(p), [2, 1, 0]) as Vec3, way: scale(on(n), -1) };
    expect(plant.turn('holder-1')!.gets(stroke)).toBe(true);
    expect(plant.turn('holder-1')!.gets({ ...stroke, p })).toBe(false);
  });

  it('says what it waits for, how far it has got, and that the next one comes', () => {
    const plant = stage({ every: 6 }), says = () => plant.says('holder-1')!, idle = new Plant(site(item('holder-1')));
    idle.advance(1);
    expect(idle.says('holder-1')).toEqual({ state: 'waits', text: 'Waits for a robot to work on it' });
    plant.advance(1);
    expect(says()).toEqual({ state: 'waits', text: 'Waits to be sanded' });
    const m = part(plant), half = Math.ceil(0.5 * countOf(patchOf(plant)));
    Object.assign(m, { still: 1, done: { sand: half } });
    expect(says()).toEqual({ state: 'works', text: 'Sanding, 50% done' });
    m.still = 60;
    expect(says()).toEqual({ state: 'waits', text: 'Waits to be sanded, 50% is' });
    m.is = 'goes';
    expect(says()).toMatchObject({ state: 'waits', text: 'The next part comes' });
  });

  it('has the same part when something else about it is changed, and a new one for another', () => {
    const plant = stage(), { site: now } = plant.layout, change = (set: Settings) => plant.refit({ ...now, items: [{ ...now.items[0], set: { ...now.items[0].set, ...set } }] });
    plant.advance(1);
    part(plant).done.sand = 7;
    change({ every: 60 });
    expect(part(plant)).toMatchObject({ n: 1, done: { sand: 7 } });
    change({ every: 60, part: 'wing' });
    expect(part(plant)).toMatchObject({ n: 2, done: {} });
  });
});

it('is counted: parts that came, went, and how many an hour', () => {
  const plant = stage({ length: 0.4, width: 0.3, every: 5 });
  plant.team.standsIn(() => { for (let t = 0; t < 300; t++) plant.advance(1); });
  const { tally } = plant, parts = tally.of('holder-1').parts;
  expect(parts).toBeGreaterThan(5);
  expect([tally.went, tally.of('main').parts, tally.came - tally.went <= 1]).toEqual([parts, parts, true]);
  expect(tally.takes! + 5).toBeCloseTo(3600 / tally.rate, -0.3);
  expect(holder.fields.every.start).toBe(15);
  expect((there(plant).it.set as HolderSet).every).toBe(5);
});
