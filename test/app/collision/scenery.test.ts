import { describe, expect, it } from 'vitest';
import { roomOf, scrapes } from '@/app/collision/scenery';
import type { Placed } from '@/app/collision/stage';
import type { Vec3 } from '@/core/math/linear/vec';
import { rodrigues } from '@/core/math/linear/mat3';
import { matToQuat } from '@/core/math/linear/transform';
import { out } from '@/core/site/frames';
import { letGo, take } from '@/core/site/run/hands';
import { Plant } from '@/core/site/run/plant';
import { Things } from '@/core/site/run/things';
import type { Item } from '@/core/site/types';
import { item, site } from '../../support/site';

/** A robot that is a stick, 1 m long and 6 cm thick, that lies along x with its tip at the origin of its body, which is at `p` and turned by `yaw`. */
function stick(p: Vec3, yaw = 0, base = 'fixed', at: Vec3 = [0, 0, 0]): Placed {
  const corners = [-1, 0].flatMap((x) => [-0.03, 0.03].flatMap((y) => [-0.03, 0.03].flatMap((z) => [x, y, z])));
  const faces = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3];
  const part = { body: 1, module: 'm', places: [[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]], mesh: () => ({ vertices: corners, faces }) };
  const frames = () => ({ xpos: Float64Array.from([0, 0, 0, ...p]), xquat: Float64Array.from([1, 0, 0, 0, ...matToQuat(rodrigues([0, 0, 1], yaw))]) });
  return { key: 'main', q: [], body: null, running: false, at: { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: at }, session: { base, assembly: { drawn: [part], modules: [{ id: 'm', label: 'stick' }] }, collision: { frames } } } as unknown as Placed;
}

function on(...items: Item[]) {
  const plant = new Plant(site(...items)), things = new Things(plant);
  return { plant, meets: (robot: Placed) => scrapes([robot], things.all()).map((s) => s.id) };
}

describe('a robot', () => {
  it('touches what it is in by more than a few millimetres, and says with which part', () => {
    const { plant, meets } = on(item('bench-1', 1, 0, 0, { height: 0.85 })), top = (z: number) => meets(stick([1, 0, z + 0.03]));
    expect([top(0.86), top(0.85), top(0.848), top(0.84)]).toEqual([[], [], [], ['bench-1']]);
    expect(scrapes([stick([1, 0, 0.84])], new Things(plant).all())).toEqual([{ robot: 'main', part: 'stick', id: 'bench-1' }]);
  });

  it('reaches into a mill through its open door, but not through the shut one or a side', () => {
    const { plant, meets } = on(item('mill-1', 0, 0), item('bench-1', 9, 9)), { it: made, kind, item: { at } } = plant.layout.items.get('mill-1')!;
    const good = plant.make('blank', 'bench-1', { x: 0, y: 0, z: 0.9, yaw: 0 }), nest = kind.nests!(made, good)[0], tip: Vec3 = [nest.x, nest.y, nest.z + 0.2];
    expect(meets(stick(tip, Math.PI))).toEqual([]);
    expect(meets(stick(tip, -Math.PI / 2))).toEqual(['mill-1']);
    expect(take(plant, good, 'main') && letGo(plant, good, out(at, nest))).toBe(true);
    for (let i = 0; i < 20; i++) plant.advance(0.25);
    expect(meets(stick(tip, Math.PI))).toEqual(['mill-1']);
  });

  it('touches people, walls from both sides and what is round, but no marks and no goods', () => {
    const { plant, meets } = on(item('hall-1', 0, 0, 0, { length: 12, width: 8 }), item('bollard-1', 2, 0), item('area-1', -2, 0), item('bench-1', -2, 2, 0, { height: 0.85 }));
    expect([meets(stick([1.5, 0, 0.5])), meets(stick([2, 0, 0.5]))]).toEqual([[], ['bollard-1']]);
    expect(meets(stick([-1.6, 0, 0.03]))).toEqual([]);
    expect([meets(stick([6.4, 2, 1])), meets(stick([6.4, 2, 1], Math.PI))]).toEqual([['hall-1'], []]);
    plant.make('box', 'bench-1', { x: 0, y: 0, z: 0.85, yaw: 0 });
    expect(meets(stick([-2, 2, 0.95]))).toEqual([]);
  });

  it('stands on its feet whatever height it was drawn at, unless it is bolted down', () => {
    const { meets } = on(item('bollard-1', 1, 0)), high = (base: string) => meets(stick([1, 0, 0.5], 0, base, [0, 0, 1]));
    expect([high('fixed'), high('floating')]).toEqual([[], ['bollard-1']]);
  });
});

it('takes up the room of its shapes, as seen from its place', () => {
  const { min, max } = roomOf(stick([1, 2, 0.5], Math.PI / 2), { x: 1, y: 0, yaw: Math.PI / 2 }).reduce((all, box) => all.union(box));
  expect([min.x, max.x, min.y, max.y, min.z, max.z].map((v) => +v.toFixed(3))).toEqual([1, 2, -0.03, 0.03, 0.47, 0.53]);
});
