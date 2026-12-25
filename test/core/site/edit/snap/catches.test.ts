import { describe, expect, it } from 'vitest';
import { cornerTo } from '@/core/site/edit/moves/corners';
import { dragged } from '@/core/site/edit/moves/drag';
import { pulled } from '@/core/site/edit/moves/grow';
import { type Dragged, type Hold, type Reach, staysFor } from '@/core/site/edit/snap/catches';
import { layout } from '@/core/site/layout';
import type { Path, Site } from '@/core/site/types';
import { item, site } from '../../../../support/site/made';

const REACH: Reach = { ends: 0.6, edges: 0.15 }, NONE: Reach = { ends: 0, edges: 0 }, ROUND: Path = [[-3, -3], [-3, 3], [3, 3], [3, -3], [-3, -3]];
const hall = item('hall-1', 0, 0, 0, { length: 20, width: 14 }), fence = item('fence-1', 0, 0, 0, { door: 'none' }, ROUND), sign = item('sign-1', 0, 0, 0, { on: 'wall' });
const between = site(item('fence-1', 0, 0, 0, { door: 'none' }, [[0, 0], [3, 0], [3, 2], [0, 2]]), item('fence-2', -3, 2.2, 0, { door: 'none' }, [[0, 0], [2, 0]]), item('fence-3', -3, 2.7, 0, { door: 'none' }, [[0, 1], [2, 0]]));

type Call = (x: number, y: number, was?: Hold | null) => Dragged;
const drag = (s: Site, id: string, reach = REACH): Call => {
  const l = layout(s), { at } = s.items.find((i) => i.id === id)!;
  return (x, y, was) => dragged(l, [id], { x: x - at.x, y: y - at.y }, reach, new Map(), was);
};

/** How often something goes elsewhere while the hand that holds it trembles by 1 cm, with and without being told what it held on to. */
function changes(call: Call, x: number, y: number, told: boolean): number {
  let was: Hold | null | undefined, last = '', many = -1;
  for (let k = 0; k < 40; k++) {
    const { site: s, hold } = call(x + 0.01 * Math.cos(k * 2.4), y + 0.01 * Math.sin(k * 2.4), told ? was : undefined), now = JSON.stringify(s.items.map((i) => [i.at, i.path, i.set]));
    if (now !== last) many++;
    [was, last] = [hold, now];
  }
  return many;
}

describe('what has caught stays, for a hand that is not quite still', () => {
  it.each<[string, Call, number, number]>([
    ['a gate between two walls of a hall', drag(site(hall, item('gate-1', 0, 0)), 'gate-1'), 9.02, 6.02],
    ['a sign between two walls', drag(site(hall, sign), 'sign-1'), 9.62, 6.62],
    ['a sign between the two sides of one', drag(site(fence, sign), 'sign-1'), 3, 1.02],
    ['a light curtain between two sides of a fence', drag(site(fence, item('curtain-1', 0, 0)), 'curtain-1'), 2.52, 2.52],
    ['a belt between two ends', drag(site(item('belt-1', 0, 0), item('belt-2', 0, 1), item('belt-3', 6, 0.5)), 'belt-3'), 2.02, 0.5],
    ['a bench that just reaches a line', drag(site(item('bench-1', 0, 0), item('bench-2', 5, 5)), 'bench-2'), 2.02, 0.15],
    ['a side that is only just square', (x, y, was) => cornerTo(layout(site(item('fence-1', 0, 0, 0, { door: 'none' }, [[0, 0], [3, 0], [3, 2], [0, 2]]))), 'fence-1', 3, { x, y }, REACH, was), -0.52, 2.15],
    ['a corner between the ends of two fences', (x, y, was) => cornerTo(layout(between), 'fence-1', 3, { x, y }, REACH, was), -1, 2.45],
    ['an end that just reaches another', (x, _, was) => pulled(layout(site(item('belt-1', 0, 0), item('belt-2', 4.53, 0))), 'belt-1', 0, x, REACH, was), 1.93, 0],
  ])('%s', (_, call, x, y) => {
    expect(changes(call, x, y, false)).toBeGreaterThan(5);
    expect(changes(call, x, y, true)).toBeLessThan(2);
  });

  it('for about as long on the screen however far away the stage is, but not once nothing is to catch', () => {
    expect([staysFor(REACH), staysFor({ ends: 1.8, edges: 0.5 })]).toEqual([expect.closeTo(0.06, 9), expect.closeTo(0.2, 9)]);
    const s = site(hall, item('gate-1', 0, 0)), { hold } = drag(s, 'gate-1')(9.5, 0);
    expect(hold).toMatchObject({ by: 'wall', in: 'hall-1' });
    expect(drag(s, 'gate-1', NONE)(9.5, 0, hold).hold).toBeNull();
    const end = cornerTo(layout(between), 'fence-1', 3, { x: -0.9, y: 2.2 }, REACH).hold;
    expect(end).toMatchObject({ by: 'end', with: 'fence-2' });
    expect(cornerTo(layout(between), 'fence-1', 3, { x: -0.97, y: 2.2 }, NONE, end).hold).toBeNull();
  });
});
