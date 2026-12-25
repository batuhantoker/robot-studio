import { describe, expect, it } from 'vitest';
import { adjusted } from '@/core/site/edit/lines/adjust';
import { cornerAdded, cornerTo } from '@/core/site/edit/moves/corners';
import { dragged } from '@/core/site/edit/moves/drag';
import { pulled } from '@/core/site/edit/moves/grow';
import { turned } from '@/core/site/edit/moves/turn';
import { layout } from '@/core/site/layout';
import { overlap } from '@/core/site/solids';
import type { Item, Path, Settings, Site } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const REACH = { ends: 0.6, edges: 0.15 }, OUT = Math.PI, ROUND: Path = [[-2, -2], [-2, 2], [2, 2], [2, -2], [-2, -2]];
/** 14 m along x and 9 m wide, with a post every 4.6 m along its sides. */
const hall = item('hall-1', 0, 0, 0, { length: 14, width: 9 }), cell = item('fence-1', 0, 0, 0, { door: 'none' }, ROUND);
const gate = item('gate-1', 0, 0), inWall = (x: number, y: number, yaw = 0): Item => item('gate-1', x, y, yaw, { stands: 'wall' }), plate = (x: number, y: number, yaw = 0): Item => item('sign-1', x, y, yaw, { on: 'wall' });

const at = (s: Site, id: string) => { const { x, y, yaw } = s.items.find((i) => i.id === id)!.at; return [x, y, yaw].map((v) => Math.round(v * 1e4) / 1e4 + 0); };
const set = (s: Site, id: string): Settings => s.items.find((i) => i.id === id)!.set;
/** Something held at a place, what it is in then, and where. */
function held(moving: Item, x: number, y: number, others: Item[] = [hall], reach = REACH) {
  const { site: s, hold } = dragged(layout(site(...others, moving)), [moving.id], { x: x - moving.at.x, y: y - moving.at.y }, reach, new Map());
  return { s, at: at(s, moving.id), set: set(s, moving.id), in: hold?.by === 'wall' ? hold.in : null };
}

describe('a gate', () => {
  it('goes into a wall within 1 m, looking out of the hall, and says that it stands there', () => {
    expect(held(gate, 6.1, 0.44)).toMatchObject({ in: 'hall-1', at: [7, 0.4, 0], set: { stands: 'wall' } });
    expect(held(gate, 7.9, 0.44)).toMatchObject({ in: 'hall-1', at: [7, 0.4, 0] });
    expect(held(item('gate-1', 0, 0, 1), -6.3, 0)).toMatchObject({ at: [-7, 0, 3.1416] });
    expect(held(gate, 5.9, 0.44)).toMatchObject({ in: null, set: {} });
    expect(held(gate, 6.9, 0.4, [hall], { ends: 0, edges: 0 })).toMatchObject({ in: null, set: {} });
  });
  it('opens that wall, and stands clear of the posts beside it', () => {
    for (const x of [-4, -2.2, 0.1, 2.4, 5]) {
      const { s, at: [, y, yaw] } = held(gate, x, 4.2), { items } = layout(s), [h, g] = [items.get('hall-1')!, items.get('gate-1')!];
      expect([y, yaw]).toEqual([4.5, 1.5708]);
      expect(h.it.gaps).toHaveLength(1);
      for (const a of g.solids) for (const b of h.solids) expect(overlap(a, b), `${a.part} in ${b.part} at ${x}`).toBeLessThan(0.02);
    }
  });
  it('is on its own frame again when it is pulled out of the wall or turned', () => {
    expect(held(inWall(7, 0), 4, 0.2)).toMatchObject({ in: null, at: [4, 0.2, 0], set: {} });
    expect(held(inWall(7, 0), 7.3, 1)).toMatchObject({ in: 'hall-1', at: [7, 1, 0], set: { stands: 'wall' } });
    expect(set(turned(layout(site(hall, inWall(7, 0))), ['gate-1'], 0.3), 'gate-1')).toEqual({});
  });
  it('finds no place where the wall has no room for it', () => {
    expect(held(item('gate-1', 0, 0, 0, { width: 5 }), 0, 4.2).in).toBeNull();
    // The back of a hangar is a door.
    expect(held(gate, -6.8, 0, [item('hall-1', 0, 0, 0, { length: 14, width: 9, type: 'hangar' })]).in).toBeNull();
  });
  it('goes to the nearest wall when it is told to stand in one', () => {
    const s = adjusted(layout(site(hall, item('gate-1', 1, -1))), 'gate-1', { stands: 'wall' });
    // As near as the post at 2.29 m lets it.
    expect([at(s, 'gate-1'), set(s, 'gate-1')]).toEqual([[0.37, -4.5, -1.5708], { stands: 'wall' }]);
  });
});

describe('a sign and what opens a fence', () => {
  it('a sign for a wall hangs on the side of it that it is held on, and one on a pole stands', () => {
    expect(held(plate(0, 0), 6.4, 1)).toMatchObject({ in: 'hall-1', at: [7, 1, 3.1416] });
    expect(held(plate(0, 0), 7.9, 1)).toMatchObject({ in: 'hall-1', at: [7.22, 1, 0] });
    expect(held(item('sign-1', 0, 0), 6.9, 1)).toMatchObject({ in: null });
    expect(held(plate(7, 1, OUT), 3, 1)).toMatchObject({ in: null, set: {} });
  });
  it('a sign has nothing to hang on where the wall is open', () => {
    // The gate leaves 3 m open, and the sign is 0.4 m wide.
    expect(held(plate(0, 0), 6.8, 0.9, [hall, inWall(7, 0)])).toMatchObject({ in: 'hall-1', at: [7, 1.7, 3.1416] });
    expect(held(plate(0, 0), 6.8, 0.3, [hall, inWall(7, 0)]).in).toBeNull();
  });
  it('a light curtain goes into a side of a fence within 0.5 m, and not into a hall', () => {
    expect(held(item('curtain-1', 5, 0, 0.3), 2.4, 0.33, [cell])).toMatchObject({ in: 'fence-1', at: [2, 0.3, 0] });
    expect(held(item('curtain-1', 5, 0, 0.3), 2.6, 0.33, [cell]).in).toBeNull();
    expect(held(item('curtain-1', 0, 0), 6.9, 0).in).toBeNull();
    expect(held(gate, 2.1, 0, [cell]).in).toBeNull();
    // It keeps clear of the corner.
    const { at: [x, y], s } = held(item('curtain-1', 5, 0), 2.1, 1.9, [cell]);
    expect([x, y < 1.2, layout(s).items.get('fence-1')!.it.gaps.length]).toEqual([2, true, 1]);
  });
});

describe('what stands in a wall', () => {
  const full = site(hall, inWall(7, 1), plate(7, -3, OUT), item('bench-1', 0, 0)), change = (to: Settings) => adjusted(layout(full), 'hall-1', to);

  it('goes along with the hall, and the things in the hall do not', () => {
    const { site: s } = dragged(layout(full), ['hall-1'], { x: 1, y: 0.5 }, REACH, new Map());
    expect([at(s, 'hall-1'), at(s, 'gate-1'), at(s, 'sign-1'), at(s, 'bench-1')]).toEqual([[1, 0.5, 0], [8, 1.5, 0], [8, -2.5, 3.1416], [0, 0, 0]]);
    expect(set(s, 'gate-1')).toEqual({ stands: 'wall' });
    expect(at(turned(layout(full), ['hall-1'], Math.PI / 2), 'gate-1')).toEqual([-1, 7, 1.5708]);
  });
  it('stays in its wall, and on its side of it, when the hall becomes another', () => {
    expect([at(change({ length: 10 }), 'gate-1'), at(change({ length: 10 }), 'sign-1')]).toEqual([[5, 1, 0], [5, -3, 3.1416]]);
    // Narrower than that it would stand past the corner.
    const [x, y] = at(change({ width: 5 }), 'gate-1');
    expect([x, y > 0 && y < 1]).toEqual([7, true]);
    const { site: s } = pulled(layout(full), 'hall-1', 0, 2, REACH);
    expect([at(s, 'hall-1'), at(s, 'gate-1'), at(s, 'bench-1')]).toEqual([[1, 0, 0], [9, 1, 0], [0, 0, 0]]);
    // On a side that gets longer at one end it stays where it is.
    const along = site(hall, plate(1, 4.5, -Math.PI / 2));
    expect(at(pulled(layout(along), 'hall-1', 0, 2, REACH).site, 'sign-1')).toEqual([1, 4.5, -1.5708]);
  });
  it('stays where it is and stands by itself when its wall is gone', () => {
    const s = change({ walls: 'back' });
    expect([at(s, 'gate-1'), set(s, 'gate-1'), at(s, 'sign-1'), set(s, 'sign-1')]).toEqual([[7, 1, 0], {}, [7, -3, 3.1416], {}]);
  });
  it('goes with the side of a fence when a corner is moved, and stays in it when one is added', () => {
    const l = layout(site(cell, item('curtain-1', 2, 0))), s = cornerTo(l, 'fence-1', 2, { x: 4, y: 2 }, REACH).site, [x, y, yaw] = at(s, 'curtain-1');
    // The side leads from (4, 2) to (2, -2) now.
    expect([yaw, (x - 2) * 2 - y - 2]).toEqual([expect.closeTo(-Math.atan2(2, 4), 3), expect.closeTo(0, 3)]);
    expect(at(cornerAdded(l, 'fence-1', 2, { x: 2, y: 0.4 }), 'curtain-1')).toEqual([2, expect.any(Number), 0]);
    expect(at(cornerAdded(l, 'fence-1', 2, { x: 2, y: 0.4 }), 'curtain-1')[1]).toBeLessThan(-0.3);
  });
});
