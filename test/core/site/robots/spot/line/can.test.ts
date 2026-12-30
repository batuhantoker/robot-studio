/** What an arm could do from where it stands, looked at quickly: never less than it gets done once it has worked out all its ways. */
import { describe, expect, it } from 'vitest';
import { out } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { nozzleBy } from '@/core/site/robots/line/fit/glued';
import { graspsOf } from '@/core/site/robots/line/fit/grasps';
import { frameOf } from '@/core/site/robots/moves/held';
import { gluable, missed, puttable, takable } from '@/core/site/robots/spot/line/can';
import { Scene } from '@/core/site/robots/spot/line/scene';
import { CUPS } from '../../../../../support/site/car/big';
import { crewOf } from '../../../../../support/site/car/crew';
import { both, line } from '../../../../../support/site/car/line';
import { PAINT } from '../../../../../support/site/holder';

/** A robot that puts panels on from the left, so far along the line and away from it. */
const fitter = (x: number, y: number, what = 'left') => line(what === 'front' ? 'painted' : 'welded', { length: 8 }, [{ entry: 'x', at: [x, y], set: { stand: 0.6 }, brings: { what, at: [-2.2, 1.8] }, glue: [1.1, 1.9] }]);
function fits(site: ReturnType<typeof line>) {
  const crew = crewOf(site, CUPS), scene = new Scene(crew), [hand] = crew.hands, there = scene.stood(site, hand);
  return { scene, hand, there, site, did: scene.gets(site).get('main')! };
}

describe('what a robot could weld', () => {
  const look = (y: number) => { const site = line('roof', {}, both('x', [0, y], { stand: 0.6 })), crew = crewOf(site), scene = new Scene(crew), [hand] = crew.hands, there = scene.stood(site, hand); return { there, did: scene.gets(site).get('main')! }; };

  it('is all where it gets all of it, and else no less than it gets', () => {
    const [near, far] = [2.5, 3.2].map(look);
    expect([near.there.share.length, missed(near.there, 1, near.there.share)]).toEqual([40, []]);
    const left = missed(far.there, 1, far.there.share);
    expect(far.did.some).toBeLessThan(35);
    expect([left.length > 3, 40 - left.length >= far.did.some]).toEqual([true, true]);
  });

  it('is left off once too much is missed, and a quick look misses no less', () => {
    const { there } = look(3.2), all = missed(there, 1, there.share).length;
    expect(missed(there, 1, there.share, 2)).toHaveLength(3);
    expect(missed(there, 1, there.share, Infinity, true).length).toBeGreaterThanOrEqual(all);
  });
});

describe('what a robot could paint', () => {
  it('is what it gets to with its gun held off the unit', () => {
    const look = (y: number) => { const site = line('primed', { stops: '2' }, both('x', [0, y], { stand: 0.9 })), crew = crewOf(site, PAINT), scene = new Scene(crew), [hand] = crew.hands, there = scene.stood(site, hand); return { all: there.share.length, left: missed(there, 1, there.share).length, did: scene.gets(site).get('main')! }; };
    const [near, far] = [2.3, 3.6].map(look);
    expect(near).toEqual({ all: 26, left: 1, did: { all: 26, some: 25 } });
    expect([far.all - far.left >= far.did.some, far.left > 3, far.left < 26]).toEqual([true, true, true]);
  });
});

describe('what a robot could put on', () => {
  it('is held the best way where that does, and else in some other place', () => {
    const hood = 'car/bonnet', [near, far] = [2.2, 2.6].map((y) => fits(fitter(1.8, y))), best = graspsOf(CUPS, hood);
    const ways = (it: typeof near) => puttable(it.there, hood, 0);
    expect(ways(near).length).toBeGreaterThan(0);
    expect(ways(near).every((way) => best.includes(way))).toBe(true);
    expect([ways(far).length > 0, ways(far).length <= 4, ways(far).some((way) => best.includes(way))]).toEqual([true, true, false]);
    // A quick look only asks for the best ones, and leaves off at the first.
    expect([puttable(near.there, hood, 0, true).length, puttable(far.there, hood, 0, true)]).toEqual([1, []]);
  });

  it('is nothing that is too heavy, or on the other side', () => {
    const { there } = fits(fitter(1.8, 2.2)), weak = { ...there, arm: { ...there.arm, lifts: 5 } };
    expect([puttable(weak, 'car/bonnet', 0), puttable(there, 'car/door-front-right', 0)]).toEqual([[], []]);
  });

  it('comes off its hanger where that is near enough, and past a nozzle where it needs glue', () => {
    const { there, site, hand } = fits(fitter(1.4, 1.9, 'front')), pane = 'car/windscreen', ways = puttable(there, pane, 0), { item, kind, it: made } = layout(site).items.get('hangers-1')!, { at } = kind.brings!(made).find((b) => b.what === pane)!;
    const from = (by: number) => takable(there, pane, frameOf(out({ ...item.at, y: item.at.y + by }, at)), ways), tip = nozzleBy(layout(site), hand.arm.base.p, 3)!;
    expect([from(0).length > 0, from(4)]).toEqual([true, []]);
    expect([gluable(there, pane, tip, ways).length > 0, gluable(there, pane, { ...tip, tip: [tip.tip[0], tip.tip[1] + 3, tip.tip[2]] }, ways), gluable(there, pane, null, ways)]).toEqual([true, [], []]);
    const bumper = puttable(there, 'car/bumper-front', 0);
    expect(gluable(there, 'car/bumper-front', null, bumper)).toEqual(bumper);
  });
});
