import { describe, expect, it } from 'vitest';
import { type Grasp, type Ray, carrying, handled, onPlane } from '@/app/controller/site/edit/grasps';
import { handles } from '@/core/site/edit/grow';
import { kindOf } from '@/core/site/kinds';
import { layout } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { item, site } from '../../../../support/site';

const down = (x: number, y: number): Ray => ({ from: [x, y, 10], dir: [0, 0, -1] }), near = { ends: 0.6, edges: 0.15 }, free = { ends: 0, edges: 0 };
const on = (items: Item[], handle: Parameters<typeof handled>[3], taken: Ray) => { const l = layout(site(...items)); return handled(l, [items[0].id], new Map(), handle, taken)!; };
const first = (g: Grasp, ray: Ray, reach = near) => { const step = g.to(ray, reach)!; return { ...step, item: step.site.items[0] }; };

it('meets a plane in front of it, but not along a look that is almost level', () => {
  expect(onPlane({ from: [0, 0, 5], dir: [1, 0, -1] })).toEqual({ x: 5, y: 0 });
  expect(onPlane({ from: [0, 0, 5], dir: [1, 0, -1] }, 2)).toEqual({ x: 3, y: 0 });
  for (const dir of [[1, 0, -0.01], [1, 0, 0], [0, 0, 1]] as const) expect(onPlane({ from: [0, 0, 5], dir: [...dir] })).toBeNull();
});

describe('the knob', () => {
  it('turns in steps that count from the stage, and in degrees when nothing is to catch', () => {
    const g = on([item('bench-1', 0, 0, 0.1)], { by: 'turn' }, down(1, 0)), at = (deg: number) => down(Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180));
    expect(first(g, at(37))).toMatchObject({ says: '45°', item: { at: { yaw: expect.closeTo(Math.PI / 4, 9) } } });
    expect(first(g, at(37), free).says).toBe('43°');
    expect(first(g, at(-94), free).says).toBe('272°');
  });
});

describe('an end', () => {
  it('is pulled by the point it was taken at, and says how long the thing is now', () => {
    const belt = item('belt-1', 0, 0, 0, { length: 2 }), { grip } = handles(layout(site(belt)), 'belt-1').find((h) => h.at.x > 0)!, g = on([belt], { by: 'end', id: 'belt-1', grip }, down(1.05, 0)), step = first(g, down(1.55, 0.7), free);
    expect([step.item.set.length, step.says]).toEqual([2.5, '2.5 m']);
    expect(first(g, down(1.05, 0)).item).toBe(belt);
  });

  it('is nothing where the thing has none', () => {
    expect(on([item('bench-1')], { by: 'end', id: 'bench-1', grip: 9 }, down(0, 0))).toBeNull();
  });
});

describe('a line on the floor', () => {
  const line = () => item('lane-1', 0, 0, 0, {}, [[0, 0], [4, 0]]);

  it('gets a corner in the middle of a side, which goes along at once', () => {
    const { item: { path } } = first(on([line()], { by: 'side', id: 'lane-1', after: 0 }, down(2, 0)), down(2, 1), free);
    expect(path).toHaveLength(3);
  });

  it('has corners that move alone', () => {
    const { item: { path, at } } = first(on([line()], { by: 'corner', id: 'lane-1', i: 1 }, down(4, 0)), down(4, 2), free), [x, y] = path!.at(-1)!;
    expect([at.x + x, at.y + y, path!.length]).toEqual([expect.closeTo(4, 6), expect.closeTo(2, 6), 2]);
  });
});

describe('something new', () => {
  const asked = { view: { x: 0, y: 0, yaw: 0 }, picked: [], robots: new Map() }, bring = (id: string, items: Item[] = []) => carrying(layout(site(...items)), kindOf(id)!, asked);

  it('goes under the pointer, and nowhere without a floor', () => {
    const g = bring('bench'), step = g.to(down(3, 2), near)!;
    expect(step.site.items.find((i) => i.id === step.made)!.at).toMatchObject({ x: 3, y: 2 });
    expect(g.to({ from: [0, 0, 5], dir: [1, 0, 0] }, near)).toBeNull();
  });

  it('catches at the end of a line', () => {
    const g = bring('belt', [item('belt-1', 0, 0, 0, { length: 2 })]), step = g.to(down(2.2, 0.2), near)!, made = step.site.items.find((i) => i.id === step.made)!;
    expect(step.hold).toMatchObject({ by: 'end', with: 'belt-1' });
    expect(layout(step.site).next.size).toBe(1);
    expect(made.at.y).toBeCloseTo(0, 6);
  });
});
