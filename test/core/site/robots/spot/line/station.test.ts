/** Better places for all who work at one place of a line, and that place set otherwise where that is of no use alone. */
import { describe, expect, it } from 'vitest';
import { problems } from '@/core/site/check/all';
import { layout } from '@/core/site/layout';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { Scene } from '@/core/site/robots/spot/line/scene';
import { betterAt, eased } from '@/core/site/robots/spot/line/station';
import type { Item, Site } from '@/core/site/types';
import { CUPS, JAWS } from '../../../../../support/site/car/big';
import { crewOf } from '../../../../../support/site/car/crew';
import { both, line } from '../../../../../support/site/car/line';
import { item } from '../../../../../support/site/made';

const SUV: OwnData = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] }, WAGON: OwnData = { like: 'car', name: 'Wagon', size: [4.4, 1.9, 1.5] };
const feet = (y: number, stand = 0.6) => both('x', [0, y], { stand }), welders = (y: number): Site => line('roof', {}, feet(y));
/** Two that weld larger cars, too far away from them, and a rack that stands so far past the end of their line. */
function suvs(rack?: number, own = SUV, at = feet(2.8)): Site {
  const base = line('roof', { length: 8 }, at), id = idOf(own), end = Math.max(...layout(base).items.get('lineend-1')!.solids.map((s) => s.at.x + s.size[0] / 2)), more: Item[] = rack ? [item('rack-1', end + rack, 9.2, 0, { bays: 6 })] : [];
  return { ...base, products: { [id]: own }, items: [...base.items.map((i) => ({ ...i, set: { ...i.set, product: id } })), ...more] };
}
const did = (site: Site) => [...new Scene(crewOf(site)).gets(site).values()], ids = (site: Site) => problems(layout(site), new Map()).map((p) => p.id), ALL = [{ all: 40, some: 40 }, { all: 40, some: 40 }];
const at = (site: Site, id: string) => layout(site).items.get(id)!.item.at;

describe('better places at a line', () => {
  it('are none where all gets done, or nobody has anything to do', () => {
    const site = welders(2.5), crew = crewOf(site), all = { on: 'station-1', set: {}, robots: {}, had: 1, gets: 1 };
    expect(betterAt(crew, site)).toEqual(all);
    expect(betterAt({ ...crew, hands: [] }, site)).toEqual(all);
  });

  it('are none for whoever has all of that done before', () => {
    const before = line('welded', {}, feet(3.4));
    expect(betterAt(crewOf(before), before)).toMatchObject({ set: {}, robots: {}, had: 1 });
  });

  it('are none either where nobody gets any further from elsewhere', () => {
    // It would take cups for the panels.
    const site = line('welded', { length: 8 }, [{ entry: 'x', at: [1.8, 2.2], set: { stand: 0.6 }, brings: { what: 'left', at: [-2.2, 1.8] } }]);
    expect(betterAt(crewOf(site, JAWS), site)).toEqual({ on: 'station-1', set: {}, robots: {}, had: 0, gets: 0 });
  });

  it('are nearer ones for all who stand too far away, and the place stays as it is, even if it takes a second look', () => {
    for (const y of [3, 3.4]) {
      const site = welders(y), found = betterAt(crewOf(site), site), to = eased(site, found);
      expect([found.on, found.set, found.gets]).toEqual(['station-1', {}, 1]);
      expect([found.had, Object.keys(found.robots)]).toEqual([did(site).reduce((n, d) => n + d.some, 0) / 80, ['main', 'r2']]);
      expect(did(to)).toEqual(ALL);
      expect([at(to, 'station-1'), ids(to)]).toEqual([at(site, 'station-1'), ids(site)]);
    }
  });

  it('leave those where they are who stand well', () => {
    const { robots, ...base } = welders(3), site = { ...base, robots: [robots![0], { ...robots![1], at: { ...robots![1].at, y: -2.4 } }] }, found = betterAt(crewOf(site), site);
    expect(Object.keys(found.robots)).toEqual(['main']);
    expect(eased(site, found).robots![1]).toEqual(site.robots[1]);
  });

  it('count each craft the same, however many pieces it has to do', () => {
    const base = line('roof', { length: 8 }, [{ entry: 'x', at: [0, -3.4], set: { stand: 0.6 } }, { entry: 'x', at: [1.8, 2.8], set: { stand: 0.6 }, brings: { what: 'left', at: [-2.2, 1.8] } }]), crew = crewOf(base, { r2: CUPS }), now = new Scene(crew).gets(base), share = (key: string) => now.get(key)!.some / now.get(key)!.all;
    expect(now.get('main')!.all).toBeGreaterThan(10 * now.get('r2')!.all);
    expect(betterAt(crew, base)!.had).toBeCloseTo((share('main') + share('r2')) / 2, 6);
  });
});

describe('a place where robots can’t get to all of a unit', () => {
  it('has it stop twice, as far apart as shows them one half after the other, and all that is joined to it goes along', () => {
    const site = suvs(), found = betterAt(crewOf(site), site), to = eased(site, found);
    expect(found).toMatchObject({ set: { stops: '2', apart: 2.25 }, gets: 1 });
    expect([did(site)[0].some < 40, did(to), ids(to)]).toEqual([true, ALL, ids(site)]);
    expect(at(to, 'lineend-1').x).toBeCloseTo(at(site, 'lineend-1').x + 2.25, 2);
    // Robots go on with their place by half of that.
    expect(to.robots![0].at.x).toBeCloseTo(site.robots![0].at.x + 1.125, 1);
  });

  it('stays as it is if a close look finds places that do, as a second stop takes time', () => {
    const site = suvs(undefined, WAGON, feet(2.65, 0.5));
    const { set, gets } = betterAt(crewOf(site), site);
    expect([set, gets]).toEqual([{}, 1]);
  });

  it('gets no longer than there is room for', () => {
    const site = suvs(1.2), found = betterAt(crewOf(site), site);
    expect(found).toMatchObject({ set: { stops: '2', apart: 0.9 }, gets: 1 });
    expect(ids(eased(site, found))).toEqual(ids(site));
  });

  it('stays as it is where the line would run into something, and then they come as near as they can', () => {
    const site = suvs(0.7), found = betterAt(crewOf(site), site), to = eased(site, found);
    expect(found.set).toEqual({});
    expect([found.gets > found.had, found.gets < 1]).toEqual([true, true]);
    expect([at(to, 'lineend-1'), ids(to)]).toEqual([at(site, 'lineend-1'), ids(site)]);
  });

  it('can be set like that on a stage where the line was moved and turned meanwhile', () => {
    const site = suvs(1.2), found = betterAt(crewOf(site), site), turned = (s: Site): Site => ({ ...s, items: s.items.map((i) => ({ ...i, at: { x: -i.at.y + 3, y: i.at.x, yaw: i.at.yaw + Math.PI / 2 } })), robots: s.robots!.map((r) => ({ ...r, at: { x: -r.at.y + 3, y: r.at.x, yaw: r.at.yaw + Math.PI / 2 } })) });
    const to = eased(turned(site), found), want = turned(eased(site, found));
    for (const [i, { at }] of to.robots!.entries()) expect([at.x, at.y]).toEqual([expect.closeTo(want.robots![i].at.x, 1), expect.closeTo(want.robots![i].at.y, 1)]);
  });
});
