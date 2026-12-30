/** A better place for one robot at a line: near the one it has, with its things, and only where more gets done. */
import { describe, expect, it, vi } from 'vitest';
import { layout } from '@/core/site/layout';
import { missed } from '@/core/site/robots/spot/line/can';
import { Search } from '@/core/site/robots/spot/line/find';
import { Scene, placeOf } from '@/core/site/robots/spot/line/scene';
import { setUp } from '@/core/site/robots/spot/line/setup';
import type { Item } from '@/core/site/types';
import { CUPS, JAWS } from '../../../../../support/site/car/big';
import { crewOf } from '../../../../../support/site/car/crew';
import { both, line } from '../../../../../support/site/car/line';
import { item } from '../../../../../support/site/made';

type Site = ReturnType<typeof line>;
function search(site: Site, grip?: typeof CUPS) {
  const crew = crewOf(site, grip), scene = new Scene(crew), [hand] = crew.hands, did = scene.gets(site).get('main')!;
  return { scene, hand, did, better: new Search(scene, site, hand, did).run(new Search(scene, site, hand).roughly().map(({ off }) => off)) };
}
const welders = (y: number, ...more: Item[]) => { const site = line('roof', {}, both('x', [0, y], { stand: 0.6 })); return { ...site, items: [...site.items, ...more] }; };

describe('a robot that welds too far away', () => {
  it('gets more done from nearer, though what falls to the other one changes with that', () => {
    const site = welders(3), { scene, did, better } = search(site), sum = (s: Pick<Site, 'id' | 'name' | 'items' | 'robots'>) => [...scene.gets(s).values()].reduce((n, d) => n + d.some, 0);
    expect(did.some).toBeLessThan(40);
    expect([placeOf(better!.site, 'main').at.y < 3, sum(better!.site) > sum(site)]).toEqual([true, true]);
    expect(better!.site.robots![1]).toEqual(site.robots![1]);
  });

  it('stays where it is if there is nothing better, or no room for that', () => {
    expect(search(welders(2.5)).better).toBeNull();
    const { x } = welders(3), { better } = search(welders(3, item('bench-1', x, 2.3, Math.PI / 2, { length: 3 })));
    expect(better === null || placeOf(better.site, 'main').at.y > 2.7).toBe(true);
  });

  it('stays where it is if it finds no better ways from anywhere, whatever a place promises', () => {
    const site = welders(3), crew = crewOf(site), scene = new Scene(crew), did = scene.gets(site).get('main')!, look = new Search(scene, site, crew.hands[0], did);
    vi.spyOn(scene, 'gets').mockReturnValue(new Map([['main', { ...did, some: did.some - 5 }]]));
    expect(look.run([{ x: 0, y: -0.6, up: 0 }])).toBeNull();
  });

  it('finds the best places of all there are, those that promise the most first', () => {
    const site = welders(3), { scene, hand } = search(site), rough = new Search(scene, site, hand).roughly();
    expect([rough.length > 0, new Set(rough.map((o) => o.can)).size]).toEqual([true, 1]);
    for (const { setup, can, theirs, isAll } of rough.slice(0, 2)) {
      const there = scene.stood(setUp(site, 'main', setup), hand), left = missed(there, 1, there.share).length;
      expect([can - theirs, isAll]).toEqual([there.share.length - left, !left]);
    }
  });
});

describe('where a place is looked for', () => {
  const roughly = (site: Site, grip?: typeof CUPS, k = 0) => { const crew = crewOf(site, grip); return new Search(new Scene(crew), site, crew.hands[k]).roughly(); };

  it('is to the line and away from it, on whichever side the robot stands', () => {
    const [left, right] = [0, 1].map((k) => roughly(welders(3.4), undefined, k)[0].off);
    expect(left.y).toBeLessThan(-0.5);
    expect(right).toEqual(left);
  });

  it('is on a stand no lower than the floor and no higher than those there are', () => {
    const stands = (what: string, at: readonly [number, number], of: string, stand: number, grip: typeof CUPS) => roughly(line(what, { length: 8 }, [{ entry: 'x', at, set: { stand }, brings: { what: of, at: [-2.2, 1.8] } }]), grip).map(({ setup }) => setup.stand);
    expect(Math.min(...stands('checked', [-0.05, 2.6], 'wheels-left', 0.1, JAWS))).toBe(0.1);
    expect(Math.max(...stands('painted', [0, 2.2], 'glass', 1.1, CUPS))).toBeLessThan(1.21);
  });

  it('is as high as it is now for a robot that nothing is bolted under', () => {
    const site = welders(3), crew = crewOf(site), [main, r2] = crew.hands, rough = new Search(new Scene({ ...crew, hands: [{ ...main, bolted: false }, r2] }), site, { ...main, bolted: false });
    expect(new Set(rough.roughly().map(({ off }) => off.up))).toEqual(new Set([0]));
  });
});

describe('a robot that puts things on', () => {
  const feet = (x: number, y: number) => [{ entry: 'x', at: [x, y], set: { stand: 0.6 }, brings: { what: 'front', at: [-2.2, 1.8] }, glue: [1.1, 1.9] }] as const;

  it('takes its conveyor and its nozzle along', () => {
    const site = line('painted', { length: 8 }, feet(1.4, 2.6)), { did, better, scene } = search(site, CUPS), next = better!.site, at = (s: typeof next, id: string) => layout(s).items.get(id)!.item.at;
    expect([did.some < 3, scene.gets(next).get('main')]).toEqual([true, { all: 3, some: 3 }]);
    const [from, to] = [site, next].map((s) => placeOf(s, 'main').at);
    expect(from.y - to.y).toBeGreaterThan(0.25);
    for (const id of ['hangers-1', 'gluer-1']) expect(Math.hypot(at(next, id).x - at(site, id).x - (to.x - from.x), at(next, id).y - at(site, id).y - (to.y - from.y)), id).toBeLessThan(0.65);
  });

  it('leaves a conveyor where it is that another robot takes from as well', () => {
    const base = line('painted', { length: 8 }, feet(1.4, 2.6)), site = { ...base, robots: [...base.robots!, { key: 'r2', at: { x: base.x - 6, y: 3, yaw: 0 }, set: { stand: 0.6, from: 'hangers-1' } }] }, { better } = search(site, CUPS);
    if (better) expect(layout(better.site).items.get('hangers-1')!.item.at).toEqual(layout(site).items.get('hangers-1')!.item.at);
    expect(better && placeOf(better.site, 'main').at.y < 2.6).toBe(true);
  });
});
