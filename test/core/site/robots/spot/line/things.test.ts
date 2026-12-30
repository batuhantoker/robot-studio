/** Where a robot's conveyor and nozzle have to stand for it: where they are if that does, or else near to that. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { puttable } from '@/core/site/robots/spot/line/can';
import { Room } from '@/core/site/robots/spot/line/room';
import { Scene, placeOf } from '@/core/site/robots/spot/line/scene';
import { type Setup, ownOf } from '@/core/site/robots/spot/line/setup';
import { type Tried, countOf, withConveyor, withNozzle } from '@/core/site/robots/spot/line/things';
import type { Item } from '@/core/site/types';
import { CUPS } from '../../../../../support/site/car/big';
import { crewOf } from '../../../../../support/site/car/crew';
import { line } from '../../../../../support/site/car/line';
import { item } from '../../../../../support/site/made';

/** A robot at a good place for panes and a bumper, with its things so far along the line from it and away from it. */
function robot(brings: readonly [number, number], glue: readonly [number, number] | undefined, ...more: Item[]) {
  const base = line('painted', { length: 8 }, [{ entry: 'x', at: [1.4, 1.9], set: { stand: 0.6 }, brings: { what: 'front', at: brings }, glue }]), site = { ...base, items: [...base.items, ...more.map((i) => ({ ...i, at: { ...i.at, x: i.at.x + base.x } }))] };
  const crew = crewOf(site, CUPS), scene = new Scene(crew), [hand] = crew.hands, { at, stand, from } = placeOf(site, 'main'), { items } = layout(site), own = ownOf(layout(site), 'main', 3), mine = Object.values(own), there = scene.stood(site, hand, mine);
  const room = new Room(site, hand, at, scene.bodies(site, hand), mine, [from, 'station-1']), setup: Setup = { at, stand, things: Object.fromEntries(mine.map((id) => { const { item: { at }, it: { set } } = items.get(id)!; return [id, { at, set }]; })) };
  const start: Tried = { setup, panels: there.share.map((d) => { const what = scene.what(there, d); return { what, grasps: puttable(there, what, d.stop) }; }) };
  return {
    start,
    conveyor: () => withConveyor(scene, site, hand, room, from, start)!,
    nozzle: () => withNozzle(scene, site, hand, room, own.nozzle, 3, start),
    off: ({ setup: { things } }: Tried, id: string) => Math.hypot(things[id].at.x - setup.things[id].at.x, things[id].at.y - setup.things[id].at.y),
  };
}

describe('the conveyor of a robot', () => {
  it('stays where it is if that is good', () => {
    const { conveyor, off } = robot([-2.2, 1.8], [1.1, 1.9]), got = conveyor();
    expect([off(got, 'hangers-1'), countOf(got.panels)]).toEqual([0, 3]);
  });

  it('comes nearer until the robot gets all off it, and no further than that takes', () => {
    const { conveyor, off, start } = robot([-2.2, 2.6], [1.1, 1.9]), got = conveyor();
    expect([countOf(start.panels), countOf(got.panels)]).toEqual([3, 3]);
    expect(off(got, 'hangers-1')).toBeGreaterThan(0.2);
    expect(off(got, 'hangers-1')).toBeLessThan(0.8);
  });

  it('goes only where there is room for it', () => {
    // The post stands beside it further back, where the robot never is.
    const post = item('bollard-1', 0.65, 8.5), [free, beside] = [[], [post]].map((more) => robot([-2.2, 2.6], [1.1, 1.9], ...more).conveyor()), x = ({ setup }: Tried) => setup.things['hangers-1'].at.x;
    expect([x(beside) < x(free), countOf(beside.panels)]).toEqual([true, 3]);
  });
});

describe('the nozzle of a robot', () => {
  it('stays where it is if that is good, and what needs no glue does without one', () => {
    const { nozzle, off } = robot([-2.2, 1.8], [1.1, 1.9]), got = nozzle();
    expect([off(got, 'gluer-1'), countOf(got.panels)]).toEqual([0, 3]);
    expect(Object.fromEntries(robot([-2.2, 1.8], undefined).nozzle().panels.map((p) => [p.what, p.grasps.length > 0]))).toEqual({ 'car/windscreen': false, 'car/windows-left': true, 'car/bumper-front': true });
  });

  it('goes further out where it is too near', () => {
    const { nozzle, off, start } = robot([-2.2, 1.8], [0.7, 1.2]), got = nozzle(), { things } = got.setup;
    expect([countOf(got.panels), off(got, 'gluer-1') > 0.1]).toEqual([3, true]);
    expect(Math.hypot(things['gluer-1'].at.x - start.setup.at.x, things['gluer-1'].at.y - start.setup.at.y)).toBeGreaterThan(1.45);
  });

  it('goes only where there is room for it and its pump', () => {
    const post = item('bollard-1', 1.4 + 1.564, 1.9 + 2.677), [free, beside] = [[], [post]].map((more) => robot([-2.2, 1.8], [0.7, 1.2], ...more).nozzle());
    expect(beside.setup.things['gluer-1'].at).not.toEqual(free.setup.things['gluer-1'].at);
    expect(countOf(beside.panels)).toBe(3);
  });
});
