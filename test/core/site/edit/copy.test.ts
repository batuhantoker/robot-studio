import { describe, expect, it } from 'vitest';
import { copied, freed, pasted } from '@/core/site/edit/copy';
import { FULL, type Robots } from '@/core/site/edit/place';
import { flat, upon } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { LIMITS } from '@/core/site/saved';
import type { Item, Site } from '@/core/site/types';
import { arm, click, clicks } from '../../../support/site/clicks';
import { clashes, joints, loose } from '../../../support/site/joints';
import { item, site } from '../../../support/site/made';

const of = (s: Site, id: string) => s.items.find((i) => i.id === id)!;
const none: Robots = new Map();
const copy = (s: Site, ids: readonly string[], robots = none) => copied(layout(s), ids, robots);
const apart = (a: Item, b: Item) => Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y);
const WALK = ['infeed', 'belt', 'mill', 'belt', 'outfeed', 'operator'];

describe('a copy', () => {
  it('goes on the line where that is free, as high as it is there', () => {
    const { site: s } = clicks(['infeed', 'belt', 'slope'], { view: flat(0, 0, 0.4) }), one = copy(s, ['slope-1']), two = copy(s, ['belt-1', 'slope-1']);
    expect([one.ids, joints(one.site).length, loose(one.site)]).toEqual([['slope-2'], 3, []]);
    expect([two.ids, joints(two.site).length, loose(two.site)]).toEqual([['belt-2', 'slope-2'], 4, []]);
    expect(Number(of(two.site, 'belt-2').set.height)).toBeGreaterThan(Number(of(s, 'belt-1').set.height ?? 0.85) + 0.05);
  });

  it('stands beside it where the line goes on already, with a way between them', () => {
    const { site: s } = clicks(['infeed', 'belt', 'belt', 'outfeed'], { robots: arm() }), { site: after, ids } = copy(s, ['belt-1'], arm());
    expect([joints(after), clashes(after, arm()), Math.abs(of(after, ids[0]).at.x - of(s, 'belt-1').at.x)]).toEqual([joints(s), [], expect.closeTo(0, 9)]);
    expect(apart(of(after, ids[0]), of(s, 'belt-1'))).toBeGreaterThan(1.4);
  });

  it('of a whole line works like the first one: those in it name each other', () => {
    const { site: s } = clicks(WALK, { robots: arm() }), { site: after, ids } = copy(s, s.items.map((i) => i.id), arm());
    expect([ids, joints(after).length, loose(after), clashes(after, arm())]).toEqual([['infeed-2', 'belt-3', 'mill-2', 'belt-4', 'outfeed-2', 'operator-2'], 4, [], []]);
    expect(of(after, 'operator-2').set).toMatchObject({ from: 'belt-3', at: 'mill-2', to: 'belt-4' });
    expect(of(after, 'infeed-2').set.what).toBe('blank');
    // Someone on their own keeps the places they have.
    expect(copy(s, ['operator-1']).site.items.at(-1)!.set).toMatchObject({ from: 'belt-1', at: 'mill-1', to: 'belt-2', look: 2 });
  });

  it('of a robot with its line works on the new one, and on its own at the same', () => {
    const works = { ...clicks(['infeed', 'belt', 'bench']).site, robots: [{ key: 'main', at: flat(0, -3), set: { from: 'belt-1', to: 'bench-1', stand: 0.4 } }] }, there: Robots = arm(flat(0, -3));
    expect(copy(works, ['infeed-1', 'belt-1', 'main'], there).site.robots!.map((r) => r.set)).toEqual([works.robots[0].set, { from: 'belt-2', to: 'bench-1', stand: 0.4 }]);
    expect(copy(works, ['main'], there).site.robots![1].set).toEqual(works.robots[0].set);
  });

  it('stands flush in a row when things are stored in it', () => {
    let s = site(item('rack-1', 0, 0, 0.3)), last = 'rack-1';
    for (let i = 0; i < 3; i++) { const next = copy(s, [last]); [s, last] = [next.site, next.ids[0]]; }
    expect(clashes(s)).toEqual([]);
    expect(s.items.slice(1).map((r) => Math.round(Math.min(...s.items.filter((o) => o !== r).map((o) => apart(o, r))) * 1e6))).toEqual([5600000, 5600000, 5600000]);
  });

  it('is made of no hall, and not at all when the stage would be too full', () => {
    const hall = clicks(['hall', 'bench']).site, full = site(...Array.from({ length: FULL - 1 }, (_, i) => item(`bollard-${i + 1}`, i, 0)));
    expect([copy(hall, ['hall-1']), copy(hall, ['hall-1', 'bench-1']).ids]).toEqual([{ site: hall, ids: [] }, ['bench-2']]);
    expect(copy(full, ['bollard-1', 'bollard-2'])).toEqual({ site: full, ids: [] });
    expect(copy(full, ['gone-1'])).toEqual({ site: full, ids: [] });
  });

  it('can be another robot, as many as a stage holds', () => {
    let s: Site = { ...site(item('bench-1', 0, 1)), robots: [{ key: 'main', entry: 'ur5e', at: flat(0, 0, 0.5) }] };
    const standing = (): Robots => new Map(s.robots!.map(({ key, at }) => [key, { at, solids: [{ part: 'base', shape: 'drum', at: upon(0, at.x, at.y), size: [0.5, 0.5, 0.5] }] }]));
    for (const key of Array.from({ length: LIMITS.robots - 1 }, (_, i) => `r${i + 2}`)) {
      const { site: after, ids } = copy(s, ['main'], standing());
      expect([ids, after.robots!.at(-1)]).toEqual([[key], { key, entry: 'ur5e', at: expect.objectContaining({ yaw: 0.5 }) }]);
      s = after;
    }
    expect([clashes(s, standing()), copy(s, ['main'], standing())]).toEqual([[], { site: s, ids: [] }]);
  });
});

describe('what is pasted', () => {
  it('goes on with what it was made for, whatever is built where it comes to', () => {
    const line = [item('station-1', 0, 0, 0, { first: 'roof' }), item('hangers-1', 0, 5, 0, { brings: 'doors-left' })], cabinets = site(item('station-1', 0, 30, 0, { product: 'cabinet' }));
    expect(pasted(layout(cabinets), line, flat()).site.items.slice(1).map((i) => i.set)).toEqual(line.map((i) => i.set));
    expect(copied(layout(cabinets), ['station-1'], arm()).site.items[1].set).toEqual({ product: 'cabinet' });
  });

  const { site: from } = clicks(WALK);

  it('has its middle at the spot, everything as it stood', () => {
    const { site: after, ids } = pasted(layout(site(item('bench-1'))), from.items, flat(20, 10)), by = (i: number) => [after.items[i + 1].at.x - from.items[i].at.x, after.items[i + 1].at.y - from.items[i].at.y];
    expect([ids.length, joints(after).length, loose(after)]).toEqual([6, 2, []]);
    expect(from.items.map((_, i) => by(i).map((v) => expect.closeTo(v, 9)))).toEqual(from.items.map(() => by(0)));
    expect(of(after, 'operator-1').set).toMatchObject({ from: 'belt-1', at: 'mill-1' });
  });

  it('names nothing that did not come along, even if something here has the same name', () => {
    const { site: after, ids } = pasted(layout(from), [of(from, 'operator-1'), of(from, 'mill-1')], flat(0, 8));
    expect([ids, of(after, 'operator-2').set]).toEqual([['operator-2', 'mill-2'], { look: 2, at: 'mill-2' }]);
  });

  it('gives way to what stands there, and brings a hall only where there is none', () => {
    const { site: after } = pasted(layout(from), [item('bench-7', 4, 4, 0.2)], flat(from.items[2].at.x, from.items[2].at.y), arm()), hall = [item('hall-3', 5, 5), item('hall-4', 9, 9), item('bench-1', 5, 6)];
    expect([clashes(after, arm()), of(after, 'bench-1').at.yaw]).toEqual([[], 0.2]);
    expect(pasted(layout(site()), hall, flat()).ids).toEqual(['hall-1', 'bench-1']);
    expect(pasted(layout(site(item('hall-1'))), hall, flat()).ids).toEqual(['bench-1']);
  });

  it('is nothing when it is too much, or unknown here', () => {
    const many = Array.from({ length: FULL + 1 }, (_, i) => item(`bollard-${i + 1}`, i, 0));
    for (const items of [many, [], [item('teapot-1')]]) expect(pasted(layout(from), items, flat())).toEqual({ site: from, ids: [] });
  });
});

describe('something moved out of the way', () => {
  const { site: line } = clicks(WALK, { robots: arm() });

  it('stands clear near by, turned as it was, and nothing else has moved', () => {
    const { site: s } = click(line, 'bench', { at: { ...of(line, 'belt-1').at, yaw: 0.8 } }), after = freed(layout(s), 'bench-1', arm());
    expect([clashes(s, arm()).length > 0, clashes(after, arm()), of(after, 'bench-1').at.yaw]).toEqual([true, [], 0.8]);
    expect(after.items.filter((i) => i.id !== 'bench-1')).toEqual(line.items);
    expect(apart(of(after, 'bench-1'), of(s, 'bench-1'))).toBeLessThan(2);
  });

  it('takes along what is joined to it', () => {
    const { site: s } = click(line, 'bench', { at: of(line, 'outfeed-1').at }), after = freed(layout(s), 'belt-2', arm());
    expect([joints(after), loose(after), clashes(after, arm())]).toEqual([joints(s), [], []]);
  });

  it('can be a robot, and what stands outside the hall', () => {
    const s: Site = { ...site(item('bench-1')), robots: [{ key: 'main', at: flat(0, 0, 1) }] }, after = freed(layout(s), 'main', arm(flat(0, 0, 1)));
    const { at } = after.robots![0], there = arm(at);
    expect([clashes(after, there), at.yaw, after.items]).toEqual([[], 1, s.items]);
    const out = freed(layout({ ...clicks(['hall']).site, items: [item('hall-1'), item('bench-1', 14, 3)] }), 'bench-1', none), { x, y } = of(out, 'bench-1').at;
    expect([x < 11.6, x > 10, Math.abs(y - 3) < 0.2, clashes(out)]).toEqual([true, true, true, []]);
  });

  it('is nothing for a hall or what is not there', () => {
    const hall = layout(site(item('hall-1')));
    expect([freed(hall, 'hall-1', none), freed(hall, 'gone-1', none)]).toEqual([hall.site, hall.site]);
  });
});
