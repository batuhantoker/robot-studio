/** Where a robot at a line has room with its things: not in the way of what is built there, nor in each other. */
import { describe, expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { Room } from '@/core/site/robots/spot/line/room';
import { Scene } from '@/core/site/robots/spot/line/scene';
import { setUp } from '@/core/site/robots/spot/line/setup';
import type { Item, Spot } from '@/core/site/types';
import { crewOf } from '../../../../../support/site/car/crew';
import { both, line } from '../../../../../support/site/car/line';
import { item } from '../../../../../support/site/made';

const [LEFT, RIGHT] = both('x', [0, 2.2], { stand: 0.6 }), own = ['hangers-1', 'gluer-1'];
function roomOf(...more: Item[]) {
  const base = line('painted', {}, [{ ...LEFT, brings: { what: 'front', at: [-2.2, 1.8] }, glue: [1.1, 1.9] }, RIGHT]), site = { ...base, items: [...base.items, ...more] }, crew = crewOf(site), [main] = crew.hands, { at } = site.robots![0];
  const room = new Room(site, main, at, new Scene(crew).bodies(site, main), own, ['station-1', 'hangers-1']), spot = (x: number, y: number): Spot => ({ x: site.x + x, y, yaw: at.yaw });
  return {
    isFree: (x: number, y: number, stand = 0.6) => room.isFree({ at: spot(x, y), stand }),
    takes: (id: string, x: number, y: number, stand = 0.6) => { const things = Object.fromEntries(own.map((o) => [o, { at: layout(site).items.get(o)!.item.at }])); return room.takes(setUp(site, 'main', { at, stand, things: { ...things, [id]: { at: { ...things[id].at, x: site.x + x, y } } } }), id, { at, stand }); },
  };
}

describe('room for a robot at a line', () => {
  it('is where it stands, but not where units go by, nor where another one is', () => {
    const { isFree } = roomOf();
    expect([isFree(0, 2.2), isFree(0.6, 2.4), isFree(0, 1.2), isFree(4, 0.9), isFree(0, -2.2)]).toEqual([true, true, false, false, false]);
  });

  it('is also where its own things are now, as they go along, but not where others stand', () => {
    const { x } = line('painted', {}, [LEFT]), { isFree } = roomOf(item('bollard-1', x + 1, 2.4));
    expect([isFree(-2.2, 4), isFree(1.1, 4.1), isFree(1, 2.4)]).toEqual([true, true, false]);
  });
});

describe('room for its conveyor', () => {
  it('is where that is, but not in the line, over its foot or over the nozzle', () => {
    const { takes } = roomOf();
    expect([takes('hangers-1', -2.2, 4), takes('hangers-1', -2.4, 4.3)]).toEqual([true, true]);
    expect([takes('hangers-1', -2.2, 1.4), takes('hangers-1', 0, 2.4), takes('hangers-1', 1.1, 4.1)]).toEqual([false, false, false]);
    // Also where it stands on the floor itself.
    expect([takes('hangers-1', -0.6, 2.4, 0), takes('hangers-1', -2.2, 4, 0)]).toEqual([false, true]);
  });

  it('isn’t in a rack or outside the hall, but it may go through a fence', () => {
    const { x } = line('painted', {}, [LEFT]), takes = (it: Item) => roomOf(it).takes('hangers-1', -2.2, 4);
    expect(takes(item('fence-1', x - 2.2, 5, 0, { height: '2', door: 'none' }, [[-3, 0], [3, 0]]))).toBe(true);
    expect([takes(item('rack-1', x - 2.2, 7)), takes(item('hall-1', x, 0, 0, { length: 40, width: 13 })), takes(item('hall-1', x, 0, 0, { length: 40, width: 24 }))]).toEqual([false, false, true]);
  });
});
