import '../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { FULL } from '@/core/site/edit/place';
import { flat, out } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { Plant } from '@/core/site/run/plant';
import type { Settings, Site, Spot } from '@/core/site/types';
import { click, clicks } from '../../../support/clicks';
import { joints, loose } from '../../../support/joints';
import { chain, item, site } from '../../../support/site';
import { Watch } from '../../../support/watch';

const of = (s: Site, id: string) => s.items.find((i) => i.id === id)!;
const long = (s: Site, id: string) => Number(of(s, id).set.length ?? 2);
const line = (length: number, yaw = 0, set: Settings = {}) => site(...chain({ x: 0, y: 0, yaw }, ['infeed-1', set], ['belt-1', { length, ...set }], ['outfeed-1', set]));
/** Lets something go so far along the belt, and beside its middle. */
const drop = (s: Site, kind: string, along: number, aside = 0) => { const { at, set } = of(s, 'belt-1'); return click(s, kind, { at: out(at, { x: along - Number(set.length ?? 2) / 2, y: aside, yaw: 1 }) }); };
const ownLength = (kind: string) => { const [a, b] = layout(click(site(), kind).site).items.get(`${kind}-1`)!.ports.filter((p) => p.id === 'in' || p.id === 'out'); return Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y); };

describe('something let go on a belt', () => {
  it('goes into the line there, as high, as wide and as fast; the belt becomes two', () => {
    for (const kind of ['merge', 'split', 'sealer', 'inspection']) for (const yaw of [0, 0.7, -2]) {
      const set = { width: 0.4, height: 1.05, speed: 0.5 }, { site: after, id } = drop(line(5, yaw, set), kind, 2.5, 0.2);
      expect([joints(after), loose(after)]).toEqual([['belt-1.out > ' + `${id}.in`, 'belt-2.out > outfeed-1.in', `${id}.out > belt-2.in`, 'infeed-1.out > belt-1.in'].sort(), []]);
      expect(of(after, id).set).toMatchObject(set);
      expect(long(after, 'belt-1') + long(after, 'belt-2') + ownLength(kind)).toBeCloseTo(5, 6);
      expect(Math.abs(long(after, 'belt-1') - long(after, 'belt-2'))).toBeLessThan(0.11);
    }
  });

  it('leaves half a metre on both sides, near an end too', () => {
    for (const along of [0.05, 0.4, 4.6, 4.95]) { const after = drop(line(5), 'merge', along).site; expect([Math.min(long(after, 'belt-1'), long(after, 'belt-2')), loose(after)]).toEqual([0.5, []]); }
  });

  it('takes the place of one end where the belt is too short for two, and moves nothing', () => {
    const before = line(2.1), { site: after } = drop(before, 'inspection', 1.9), { site: first } = drop(before, 'inspection', 0.1);
    expect([joints(after), joints(first)]).toEqual([['belt-1.out > inspection-1.in', 'infeed-1.out > belt-1.in', 'inspection-1.out > outfeed-1.in'], ['belt-1.out > outfeed-1.in', 'infeed-1.out > inspection-1.in', 'inspection-1.out > belt-1.in']]);
    expect([of(after, 'outfeed-1').at, of(first, 'infeed-1').at, loose(after), loose(first)]).toEqual([of(before, 'outfeed-1').at, of(before, 'infeed-1').at, [], []]);
  });

  it('makes room in a line that is too short even for that: the side with less on it moves', () => {
    const { site: before } = clicks(['infeed', 'belt', 'belt', 'belt', 'outfeed']), { site: after } = drop(before, 'sealer', 1), still = before.items.filter((i) => !['infeed-1', 'belt-1'].includes(i.id));
    expect([joints(after).length, loose(after), long(after, 'belt-1'), long(after, 'belt-4')]).toEqual([6, [], 0.5, 0.5]);
    expect(after.items.filter((i) => still.some((o) => o.id === i.id))).toEqual(still);
  });

  it('stays where it was let go beside a belt, in a ring that cannot open, or when it is not made for a line', () => {
    const at: Spot = { x: 1.3, y: 0.7, yaw: 1 }, stays = (s: Site, kind: string, set?: Settings) => { const { site: after, id } = click(s, kind, { at }, set); return of(after, id).at === at && after.items.length === s.items.length + 1; };
    const belt = site(item('belt-1', 1, 0)), on = site(item('belt-1', 1, 0.7));
    expect([stays(belt, 'merge'), stays(on, 'merge'), stays(on, 'belt'), stays(on, 'curve'), stays(on, 'slope'), stays(on, 'bench')]).toEqual([true, false, true, true, true, true]);
    const four = ['belt', 'curve', 'belt', 'curve', 'belt', 'curve', 'belt', 'curve'], { site: ring } = clicks(four, { view: flat(0, 0) }), middle = of(ring, 'belt-1').at;
    expect(joints(ring)).toHaveLength(8);
    expect(of(click(ring, 'sealer', { at: middle }).site, 'sealer-1').at).toEqual(middle);
  });

  it('leaves whoever takes parts from the end of the belt a belt to take them from', () => {
    const { site: works } = clicks(['infeed', 'belt', 'mill', 'belt', 'outfeed', 'operator']), held = { ...works, items: works.items.map((i) => (i.id === 'belt-1' ? { ...i, set: { length: 4, hold: true }, at: { ...i.at, x: i.at.x - 1 } } : i.id === 'infeed-1' ? { ...i, at: { ...i.at, x: i.at.x - 2 } } : i)) };
    const { site: two } = drop(held, 'inspection', 1.5), { site: one } = drop(works, 'inspection', 1);
    expect([of(two, 'operator-1').set.from, of(two, 'belt-1').set.hold, of(two, 'belt-3').set.hold, loose(two)]).toEqual(['belt-3', undefined, true, []]);
    expect([of(one, 'operator-1').set.from, of(one, 'operator-1').at, joints(one)[0]]).toEqual(['belt-1', of(works, 'operator-1').at, 'belt-2.out > outfeed-1.in']);
    expect(joints(one)).toContain('inspection-1.out > belt-1.in');
  });

  it('only takes one half more than a full stage holds if it can do without the other', () => {
    const { items } = line(5), rest = Array.from({ length: FULL - 1 - items.length }, (_, i) => item(`bollard-${i + 1}`, i, 9)), after = drop(site(...items, ...rest), 'merge', 2.5).site;
    expect([after.items.length, joints(after).length, loose(after)]).toEqual([FULL, 3, []]);
  });

  it('lets goods through as before', () => {
    const plant = new Plant(drop(line(4), 'sealer', 2).site), watch = new Watch(plant), came = new Set<string>();
    for (let t = 0; t < 40; t++) { watch.run(1); for (const g of plant.goods.values()) if (g.on === 'outfeed-1') came.add(g.id); }
    expect([came.size > 1, [...watch.wrong]]).toEqual([true, []]);
  });
});
