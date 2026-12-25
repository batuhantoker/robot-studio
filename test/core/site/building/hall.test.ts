import { describe, expect, it } from 'vitest';
import { along } from '@/core/site/building/gate';
import { type HallSet, type Side, THICK, type Way, framesOf, inWall, isEnd, postsOf, rise, sideOf, wallsOf, waysOf } from '@/core/site/building/parts/shell';
import { into, out } from '@/core/site/frames';
import { kindOf, made } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';
import type { Solid } from '@/core/site/kind';
import { covers, overlap } from '@/core/site/solids';
import type { Item, Settings, Spot } from '@/core/site/types';
import { item, site } from '../../../support/site/made';

const hall = (set: Settings = {}, at: Spot = { x: 0, y: 0, yaw: 0 }): Item => item('hall-1', at.x, at.y, at.yaw, set);
const setOf = (set: Settings = {}) => made(kindOf('hall')!, { set }).set as HallSet;
/** What of the hall stands at a place on the stage, `z` over the floor. */
const stands = (items: Item[], x: number, y: number, z = 1) =>
  layout(site(...items)).items.get('hall-1')!.solids.filter((s) => covers(s, x, y) && z >= s.at.z && z <= s.at.z + s.size[2]).map((s) => s.part);
const TYPES = ['workshop', 'warehouse', 'hangar'];

describe('a hall', () => {
  it('keeps its floor clear between the walls and under the roof', () => {
    for (const type of TYPES) for (const [length, width] of [[12, 8], [24, 14], [60, 30]]) {
      const set = setOf({ type, length, width }), { solids } = layout(site(hall({ type, length, width }))).items.get('hall-1')!;
      const deep = Math.max(...postsOf(set).map((p) => p.deep));
      const room: Solid = { part: 'room', shape: 'box', at: { x: 0, y: 0, z: 0, yaw: 0 }, size: [length - 2 * deep - 0.8, width - 2 * deep - 0.8, set.height] };
      expect(solids.filter((s) => overlap(s, room) > 0.001).map((s) => [type, length, s.part])).toEqual([]);
    }
  });

  it('has a frame at each end and one every 6 m at most, on both sides', () => {
    for (const length of [6, 12, 24, 25, 60]) {
      const xs = framesOf(setOf({ length })), gaps = xs.slice(1).map((x, i) => x - xs[i]);
      expect([Math.max(...gaps) <= 6.01, Math.abs(xs[0] + xs[xs.length - 1]) < 1e-9, xs[0] > -length / 2]).toEqual([true, true, true]);
    }
  });

  it('is highest along its middle', () => {
    for (const type of TYPES) {
      const set = setOf({ type });
      expect([rise(set, 0) > rise(set, 3), rise(set, 3) > 0, Math.abs(rise(set, set.width / 2)) < 1e-9, rise(set, 3) - rise(set, -3)]).toEqual([true, true, true, 0]);
    }
  });

  it('is shut all round, or only at the back like a film set', () => {
    const at = (set: Settings) => [[-12.1, 1], [2, 7.1], [12.1, 1], [2, -7.1]].map(([x, y]) => stands([hall({ length: 24, width: 14, ...set })], x, y).length > 0);
    expect([at({}), at({ walls: 'back' })]).toEqual([[true, true, true, true], [true, true, false, false]]);
  });
});

describe('what stands in a wall', () => {
  const turned = { x: 3, y: -2, yaw: 0.7 };
  /** A gate in the middle of each wall that has one, wherever the hall stands. */
  const gates = wallsOf(setOf({ length: 21, width: 14 })).map(({ side, at }) => ({ side, at: out(turned, { ...at, z: 0 }) }));

  it('opens it as far as a gate goes, on every side', () => {
    for (const { side, at } of gates) {
      const items = [hall({ length: 21, width: 14 }, turned), item('gate-1', at.x, at.y, at.yaw, { stands: 'wall' })];
      const { x, y } = out(at, { x: THICK / 2, y: 0, yaw: 0 }), beside = out(at, { x: THICK / 2, y: 1.6, yaw: 0 });
      const over = stands(items, x, y, 3.1).length > 0, next = stands(items, beside.x, beside.y).length > 0;
      expect([side, stands(items, x, y, 1), stands(items, x, y, 2.9), over, next]).toEqual([side, [], [], true, true]);
    }
  });

  it('opens it also where a gate stands a little beside its line, but not from further away', () => {
    const at = (off: number) => stands([hall({ length: 24, width: 14 }), item('gate-1', 2, 7 + off, Math.PI / 2, { stands: 'wall' })], 2, 7.1);
    expect([at(0.2), at(-0.2), at(1).length > 0]).toEqual([[], [], true]);
  });

  it('is a belt that goes through it, also at an angle, and not one that runs along it', () => {
    const length = 24, width = 14, at = (...items: Item[]) => stands([hall({ length, width }), ...items], 3, -7.1);
    expect(at(item('belt-1', 3, -7.1, Math.PI / 2))).toEqual([]);
    expect(at(item('belt-1', 3, -7.1, 1.1))).toEqual([]);
    expect(at(item('belt-1', 3, -7.45, 0, { length: 6 }))).toEqual(['wall']);
    expect(at(item('belt-1', 3, -7.3, Math.PI / 2, { length: 0.5 }))).toEqual(['wall']);
  });

  it('is two conveyors that are joined in it, as high as the higher one, and not one that only ends there', () => {
    const at = (z: number, ...items: Item[]) => stands([hall({ length: 24, width: 14 }), ...items], 3, -7.1, z);
    const belt = item('belt-1', 3, -6.1, -Math.PI / 2), housing = item('outfeed-1', 3, -7.55, -Math.PI / 2);
    expect([at(0.5, belt, housing), at(1.38, belt, housing), at(0.5, belt)]).toEqual([[], [], ['wall']]);
  });

  it('leaves the wall over it, and under it where it begins over the floor', () => {
    const set = setOf({ length: 24, width: 14 }), gap: Solid = { part: 'gap', shape: 'box', at: { x: 0, y: 7.1, z: 1, yaw: 0 }, size: [2, 1, 0.5] };
    expect(waysOf(set, [gap])).toEqual([{ side: 'left', along: expect.closeTo(0, 9), width: expect.closeTo(2, 9), low: 1, high: 1.5 }]);
    const solids = kindOf('hall')!.solids({ set, path: [], gaps: [gap] }).filter((s) => s.part === 'wall' && covers(s, 0, 7.1));
    expect(solids.map((s) => [s.at.z, s.at.z + s.size[2]]).sort((a, b) => a[0] - b[0])).toEqual([[0, 1], [1.5, set.height]]);
  });

  it('makes the posts of an end wall give way, but not those that carry the roof', () => {
    const set = setOf({ length: 24, width: 14 }), all = (side: Side, ways: Way[] = []) => postsOf(set, ways).filter((p) => p.side === side);
    const gone = (side: Side, along: number) => all(side).length - all(side, [{ side, along, width: 3, low: 0, high: 3 }]).length;
    expect([gone('front', all('front')[0].along), gone('left', 0)]).toEqual([1, 0]);
  });
});

describe('the place for a gate', () => {
  const set = setOf({ length: 24, width: 14 });

  it('is on the nearest wall between two frames, looking out', () => {
    const wide = along(3);
    for (const near of [{ x: 0, y: 6.6, yaw: 0 }, { x: 5, y: -7.4, yaw: 2 }, { x: -11.5, y: 3, yaw: 0 }, { x: 12.3, y: -6.9, yaw: 0 }]) {
      const spot = inWall(set, near, wide)!, wall = wallsOf(set).find((w) => Math.abs(into(w.at, spot).x) < 1e-9 && Math.abs(into(w.at, spot).yaw) < 1e-9)!;
      const frames = isEnd(wall.side) ? [] : postsOf(set).filter((p) => p.side === wall.side), { y } = into(wall.at, spot);
      expect([Math.hypot(spot.x - near.x, spot.y - near.y) < 2.5, frames.some((p) => Math.abs(p.along - y) < (wide + p.wide) / 2 - 1e-9)]).toEqual([true, false]);
    }
  });

  it('leaves a gate clear of all of the hall, wherever along a wall it is held', () => {
    const at = { x: 1.3, y: -2.7, yaw: 0.3 }, met = new Set<string>();
    let many = 0;
    for (const type of ['workshop', 'hangar']) for (const [length, width] of [[24, 14], [60, 30]]) for (const wide of [2.4, 5]) {
      const its = setOf({ type, length, width });
      for (const wall of wallsOf(its)) for (let y = 1 - wall.length / 2; y < wall.length / 2; y += 1.9) {
        const spot = inWall(its, out(wall.at, { x: 0, y, yaw: 0 }), along(wide));
        if (!spot) continue;
        const g = out(at, spot), { items } = layout(site(hall({ type, length, width }, at), item('gate-1', g.x, g.y, g.yaw, { stands: 'wall', width: wide })));
        for (const a of items.get('gate-1')!.solids) for (const b of items.get('hall-1')!.solids) if (overlap(a, b) > 0) met.add(`${wall.side}: ${a.part} in ${b.part}`);
        many++;
      }
    }
    expect([many > 300, [...met]]).toEqual([true, []]);
  });

  it('stays in its wall, and as far along it, when that wall moves', () => {
    const spot = inWall(set, { x: 5, y: 7, yaw: 0 }, 3)!, side = sideOf(set, spot)!, now = inWall(setOf({ length: 24, width: 20 }), spot, 3, Infinity, side)!;
    expect([side, now, sideOf(set, { x: 5, y: 3, yaw: 0 })]).toEqual(['left', { ...spot, y: 10 }, null]);
  });

  it('is nowhere in the middle of the room, nor where it is too wide', () => {
    expect([inWall(set, { x: 0, y: 0, yaw: 0 }, 3), inWall(set, { x: 0, y: 7, yaw: 0 }, 6.5), inWall(setOf({ type: 'hangar' }), { x: -12, y: 0, yaw: 0 }, 3)]).toEqual([null, null, null]);
  });
});
