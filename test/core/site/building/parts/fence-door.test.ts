import { describe, expect, it } from 'vitest';
import { DOOR, leafOf } from '@/core/site/building/parts/fence-door';
import { planFence } from '@/core/site/building/parts/fence-plan';
import { flat, out, upon } from '@/core/site/frames';
import type { Solid } from '@/core/site/kind';
import { topOf } from '@/core/site/solids';
import type { Path } from '@/core/site/types';

const CELL: Path = [[-2, -1.5], [2, -1.5], [2, 1.5], [-2, 1.5], [-2, -1.5]];
const plan = (path: Path, door: string, gaps: Solid[] = [], height = '2.3') => planFence({ set: { height, door }, path, gaps });
/** The middle of the way through a door. */
const middle = (p: ReturnType<typeof plan>) => out(p.door!.at, flat(p.door!.bay / 2));

describe('the door of a fence', () => {
  it('is where it is wanted, a metre wide', () => {
    const at = (door: string) => { const p = plan([[-3, 0], [3, 0]], door); return [p.door!.bay, middle(p).x]; };
    expect(at('start')).toEqual([1.02, expect.closeTo(-3 + 0.025 + 0.51, 9)]);
    expect(at('middle')).toEqual([1.02, expect.closeTo(0, 9)]);
    expect(at('end')).toEqual([1.02, expect.closeTo(3 - 0.025 - 0.51, 9)]);
    expect(plan([[-3, 0], [3, 0]], 'none').door).toBeNull();
  });

  it('is narrower where a side is short, goes to the next side where there is no room, and is left out where there is none at all', () => {
    expect([2.3, 1.9, 1.5].map((long) => plan([[0, 0], [long, 0]], 'middle').door?.bay)).toEqual([1.02, 0.82, 0.62]);
    expect(middle(plan([[0, 0], [1, 0], [1, 4]], 'start')).x).toBeCloseTo(1, 9);
    expect(plan([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], 'middle').door).toBeNull();
  });

  it('keeps clear of what goes through the fence, with all of its way', () => {
    const through: Solid = { part: 'gap', shape: 'box', at: upon(0, 0, 0, Math.PI / 2), size: [2, 0.78, 1.25] }, p = plan([[-3, 0], [3, 0]], 'middle', [through]);
    expect(Math.abs(middle(p).x)).toBeGreaterThan(0.39 + 0.51);
    for (const open of [0, 1]) expect(Math.abs(leafOf(p.door!, open).at.x) - 0.53).toBeGreaterThan(0.39);
  });

  it('slides along the outside of a cell, whichever way that is drawn', () => {
    for (const path of [CELL, [...CELL].reverse()]) for (const door of ['start', 'middle', 'end']) for (const open of [0, 1]) {
      const { at: { x, y } } = leafOf(plan(path, door).door!, open);
      expect(Math.max(Math.abs(x) - 2, Math.abs(y) - 1.5)).toBeCloseTo(DOOR.off, 9);
    }
  });

  it('leaves its whole way free when it is open, and none when it is shut', () => {
    const { door } = plan(CELL, 'middle'), ends = (open: number) => { const { at, size } = leafOf(door!, open), dx = (at.x - door!.at.x) * Math.cos(door!.at.yaw) + (at.y - door!.at.y) * Math.sin(door!.at.yaw); return [dx - size[0] / 2, dx + size[0] / 2]; };
    expect(ends(0)[0]).toBeLessThan(0.011);
    expect(ends(0)[1]).toBeGreaterThan(door!.bay);
    expect(ends(1)[0]).toBeGreaterThan(door!.bay);
  });

  it('hangs high enough to walk under in a low fence too', () => {
    const p = plan(CELL, 'middle', [], '1.4'), tall = p.posts.filter((post) => post.tall > 1.4);
    expect(tall.map((post) => post.tall)).toEqual([2.3, 2.3, 2.3]);
    expect(p.walls.filter((w) => w.part === 'door rail').map((w) => w.at.z)).toEqual([2.31]);
    expect(Math.max(...p.walls.filter((w) => w.part === 'fence').map(topOf))).toBe(1.4);
  });
});
