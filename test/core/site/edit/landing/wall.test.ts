import '../../../../support/stand-ins/fill';
import { describe, expect, it } from 'vitest';
import { freed } from '@/core/site/edit/copy';
import { flat, into } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import type { Site, Spot } from '@/core/site/types';
import { arm, click, clicks } from '../../../../support/clicks';
import { clashes } from '../../../../support/joints';
import { item, site } from '../../../../support/site';

const of = (s: Site, id: string) => s.items.find((i) => i.id === id)!;
const doorsOf = (s: Site, id = 'fence-1') => layout(s).items.get(id)!.solids.filter((p) => p.moves);

describe('a gate', () => {
  it('goes into the wall of the hall that is nearest, clear of its posts and of other gates', () => {
    const { site: s, ids } = clicks(['hall', ...Array.from({ length: 6 }, () => 'gate')], { view: flat(2, 1) });
    expect(ids.slice(1).map((id) => of(s, id).set.stands)).toEqual(Array(6).fill('wall'));
    const { x, y, yaw } = into(of(s, 'hall-1').at, of(s, 'gate-1').at);
    expect([Math.abs(x) < 2.1, y, yaw]).toEqual([true, expect.closeTo(7, 9), expect.closeTo(Math.PI / 2, 9)]);
    expect(clashes(s)).toEqual([]);
  });

  it('goes where whoever looks can see it, unless they look at the wall that is cut away', () => {
    const hall = clicks(['hall']).site, at = (view: Spot) => { const { x, y } = of(click(hall, 'gate', { view }).site, 'gate-1').at; return [Math.round(x), Math.round(y)]; };
    expect([at(flat(2, -1)), at(flat(2, -5)), at(flat(-11, 0)), at(flat(2, 1, Math.PI))]).toEqual([[2, 7], [2, -7], [-12, 0], [2, -7]]);
  });

  it('stands on its own without a hall, in a wall that is too low, or when all are full', () => {
    const low = click(site(), 'hall', {}, { height: 3 }).site, small = clicks(['gate', 'gate', 'gate', 'gate', 'gate', 'gate'], {}, click(site(), 'hall', {}, { length: 6, width: 5 }).site);
    expect(of(click(site(), 'gate').site, 'gate-1').set).toEqual({});
    expect(of(click(low, 'gate').site, 'gate-1').set).toEqual({});
    expect(of(click(low, 'gate', {}, { height: 2.2 }).site, 'gate-1').set.stands).toBe('wall');
    expect([of(small.site, 'gate-1').set.stands, of(small.site, 'gate-6').set.stands, clashes(small.site)]).toEqual(['wall', undefined, []]);
  });

  it('goes neither where a film set has no wall nor into the doors of a hangar', () => {
    for (const [set, view] of [[{ walls: 'back' }, flat(0, -6)], [{ type: 'hangar' }, flat(-11, 0)]] as const) {
      const s = click(click(site(), 'hall', {}, set).site, 'gate', { view }).site;
      expect([of(s, 'gate-1').set.stands, clashes(s)]).toEqual(['wall', []]);
    }
  });

  it('is moved along the wall when something is in its way', () => {
    const { site: s } = clicks(['hall', 'gate']), at = of(s, 'gate-1').at, blocked = { ...s, items: [...s.items, item('rack-1', at.x, at.y - 0.6, -Math.PI / 2)] }, after = freed(layout(blocked), 'gate-1', new Map());
    expect([of(after, 'gate-1').at.y, of(after, 'gate-1').at.x === at.x, clashes(after)]).toEqual([expect.closeTo(at.y, 9), false, []]);
  });
});

describe('a light curtain', () => {
  it('goes into the nearest side of a fence, which keeps its door', () => {
    const { site: s } = clicks(['fence', 'curtain'], { robots: arm() }), fence = of(s, 'fence-1'), { x, y } = into(fence.at, of(s, 'curtain-1').at);
    expect([x, y]).toEqual([expect.closeTo(-1.5, 9), expect.closeTo(0, 9)]);
    expect([doorsOf(s), clashes(s)]).toEqual([doorsOf({ ...s, items: [fence] }), []]);
  });

  it('stands on its own where there is no fence, or no more room in it', () => {
    const both = clicks(['fence', 'curtain', 'curtain']).site, lone = clicks(['rail', 'curtain']).site;
    expect([doorsOf(both).length, clashes(both), clashes(lone)]).toEqual([1, [], []]);
    expect(layout(lone).items.get('rail-1')!.solids).toHaveLength(1);
  });
});

describe('a sign', () => {
  it('hangs outside beside the door of a fence, and not where the door slides', () => {
    const { site: s } = clicks(['fence', 'sign', 'sign'], { robots: arm() }), [door] = doorsOf(s), fence = of(s, 'fence-1');
    for (const id of ['sign-1', 'sign-2']) {
      const { set, at } = of(s, id), p = into(fence.at, at);
      expect([set, p.y > 1.5, Math.hypot(at.x - door.at.x, at.y - door.at.y) < 2]).toEqual([{ on: 'wall' }, true, true]);
      expect(Math.cos(p.yaw - Math.PI / 2)).toBeCloseTo(1, 9);
    }
    expect(clashes(s)).toEqual([]);
  });

  it('hangs on the wall of a hall and looks into it, else it stands on its pole', () => {
    const { site: s } = clicks(['hall', 'sign']), { at, set } = of(s, 'sign-1');
    expect([at.y, Math.sin(at.yaw), set]).toEqual([expect.closeTo(7, 9), expect.closeTo(-1, 9), { on: 'wall' }]);
    expect(of(click(site(item('fence-1', 0, 0, 0, { height: '1.4' })), 'sign').site, 'sign-1').set).toEqual({});
  });
});
