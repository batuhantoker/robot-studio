import { describe, expect, it } from 'vitest';
import type { DockMemory } from '@/core/site/building/dock';
import { into } from '@/core/site/frames';
import { Plant } from '@/core/site/run/plant';
import type { PalletMemory } from '@/core/site/storage/pallet';
import type { Item, Settings } from '@/core/site/types';
import { docked } from '../../../support/site/docked';
import { item, site } from '../../../support/site/made';
import { fill } from '../storage/handling';
import { TruckWatch, memoryOf, placeOf } from './watch';

const TRUCK = 'truck-1', DOCK = 'dock-1', P = 'pallet-1';
const DOCKED = docked({ x: 4, y: 0, yaw: 0 }), OUT: Settings = { load: 'none', high: 0.5 };
const on = (...items: Item[]) => { const plant = new Plant(site(...items)); return { plant, watch: new TruckWatch(plant), m: memoryOf(plant, TRUCK), dock: plant.memory(DOCK) as DockMemory }; };

describe('a truck', () => {
  it('takes a full pallet to the lorry, brings an empty one, and goes back to its place', () => {
    const { plant, watch, m, dock } = on(item(P, -3, -1.5, 0.3, OUT), ...DOCKED), goods = fill(plant, P, 'carton'), was = goods.map((g) => plant.poseOf(g)), did = [m.does as string];
    let [lay, size] = [goods.map(() => ''), goods.length];
    watch.run(100, () => {
      if (did.at(-1) !== m.does) did.push(m.does);
      // They lie on its forks as they lay on the floor.
      if (m.load && size) {
        const now = plant.on(TRUCK).map((g) => { const { x, y, yaw } = into(placeOf(plant, TRUCK), plant.poseOf(g)); return [x, y, yaw, plant.poseOf(g).z - m.lift].map((v) => v.toFixed(6)).join(); });
        expect(now).toHaveLength(4);
        if (lay[0]) expect(now).toEqual(lay);
        lay = now;
      }
      // Nobody sees them go.
      if (plant.goods.size !== size) expect([plant.goods.size, dock.up, m.in]).toEqual([0, 0, DOCK]);
      size = plant.goods.size;
    });
    expect(did).toEqual(['rests', 'fetches', 'lifts', 'takes', 'changes', 'brings', 'lowers', 'rests']);
    expect(was.map(({ z }) => z)).toEqual(goods.map(() => 0.144));
    expect([...watch.wrong, watch.changed, plant.goods.size, plant.on(P).length]).toEqual([1, 0, 0]);
    expect([placeOf(plant, TRUCK), plant.says(TRUCK)]).toEqual([plant.layout.items.get(TRUCK)!.item.at, { state: 'waits', text: 'Parked, no pallet to change' }]);
    expect(fill(plant, P, 'carton')).toHaveLength(4);
  });

  it('brings a full one for an empty one, with everything exactly where it was on the first', () => {
    const { plant, watch, m, dock } = on(item(P, -3, -1.5, 0.3, { cartons: 2 }), ...DOCKED), was = plant.on(P).map((g) => ({ ...g.at })), old = plant.on(P).map((g) => g.id);
    old.forEach((id) => plant.drop(plant.goods.get(id)!));
    let size = 0;
    watch.run(100, () => {
      if (plant.goods.size !== size) expect([plant.goods.size, dock.up, m.in]).toEqual([8, 0, DOCK]);
      size = plant.goods.size;
    });
    expect([...watch.wrong, watch.changed]).toEqual([1]);
    expect(plant.on(P).map((g) => g.at)).toEqual(was);
    expect(plant.on(P).some((g) => old.includes(g.id))).toBe(false);
  });

  it('leaves a pallet that isn’t done with, and waits a moment with one that is', () => {
    const { plant, watch, m } = on(item(P, -3, -1.5, 0, OUT), ...DOCKED);
    fill(plant, P, 'carton').slice(3).forEach((g) => plant.drop(g));
    watch.run(20);
    expect(m.does).toBe('rests');
    fill(plant, P, 'carton');
    watch.run(1.9);
    expect(m.does).toBe('rests');
    watch.run(0.3);
    expect(m.does).toBe('fetches');
  });

  it('sees to the pallet first that has waited longest', () => {
    const { plant, watch, m } = on(item(P, -3, -2.5, 0, OUT), item('pallet-2', -5, 2, 0, OUT), item('pallet-3', -1, -3.5, 0, OUT), ...DOCKED), places: string[] = [];
    for (const id of ['pallet-2', P, 'pallet-3']) {
      fill(plant, id, 'carton');
      watch.run(0.5);
    }
    watch.run(200, () => { if (m.place && places.at(-1) !== m.place) places.push(m.place); });
    expect([places, watch.changed, ...watch.wrong]).toEqual([['pallet-2', P, 'pallet-3'], 3]);
  });

  it('leaves a pallet to another that has nothing to do and stands nearer to it', () => {
    const { plant, watch, m } = on(item(P, -3, -2.5, 0, OUT), ...DOCKED, item('truck-2', -1.5, -4.5, 0)), other = memoryOf(plant, 'truck-2');
    fill(plant, P, 'carton');
    watch.run(4);
    expect([m.does, other.does, other.place]).toEqual(['rests', 'fetches', P]);
  });

  it('makes way for nobody on its way out of the lorry, and does so once it is out', () => {
    const { plant, watch, m } = on(item(P, -3, -1.5, 0.3, OUT), ...DOCKED, item('truck-2', 2.5, -6, 0)), other = memoryOf(plant, 'truck-2'), told = new Set<string>();
    fill(plant, P, 'carton');
    let steps = 0;
    watch.run(60, () => {
      if (m.does !== 'brings' || !m.way) return;
      told.add(`${m.berth?.of ?? 'out'} ${m.yields}`);
      Object.assign(other, { asks: TRUCK, wants: [{ x: 3, y: 0, r: 0.4 }] });
      // As if somebody stood before it every now and then.
      if (!(++steps % 60)) [m.speed, m.stuck] = [0, 1];
    });
    expect([[...told], ...watch.wrong]).toEqual([[`${DOCK} `, 'out ', 'out truck-2']]);
  });

  it('keeps the dock it has set off for while it makes way for somebody', () => {
    const far = item('dock-2', -12, 0, Math.PI), second = item('pallet-2', -7, 3, 0, OUT), { plant, watch, m } = on(item(P, -3, -1.5, 0.3, OUT), second, ...DOCKED, far, item('truck-2', -7, -6, 0)), other = memoryOf(plant, 'truck-2'), had = new Set<string>(), made = new Set<string>();
    fill(plant, P, 'carton');
    let since = Infinity;
    watch.run(100, () => {
      if (m.does !== 'takes' || !m.load) return;
      if (since === Infinity && m.dock) since = plant.time;
      if (m.yields) made.add(m.yields);
      if (plant.time > since) had.add(m.dock);
      // As if the other one wanted to go through where it is just now.
      if (plant.time > since + 6 && plant.time < since + 12) Object.assign(other, { asks: TRUCK, wants: [{ ...placeOf(plant, TRUCK), r: 0.4 }] });
      if (plant.time > since + 6 && !made.size) [m.speed, m.stuck] = [0, 1];
    });
    expect([[...made], [...had], watch.changed, ...watch.wrong]).toEqual([['truck-2'], [DOCK], 1]);
  });

  it.each([['is held up on the way there', 30], ['finds one that can’t make way for it parked in the only way', 13]])('goes to another dock if it %s', (_, x) => {
    // The near one is at the end of a passage in which no truck can turn.
    const wall = { height: '2', door: 'none' }, fences = [1, -1].map((s) => item(`fence-${s > 0 ? 1 : 2}`, 0, 0, 0, wall, [[0, s * 0.9], [20.4, s * 0.9], [20.4, s * 9], [0, s * 9], [0, s * 0.9]]));
    const { plant, watch, m } = on(item(P, -3, 0, 0, OUT), item(TRUCK, -3, -4, 0), item('truck-2', x, 0, 0), ...fences, item(DOCK, 21, 0), item('dock-2', -30, 0, Math.PI)), other = memoryOf(plant, 'truck-2'), docks: string[] = [];
    fill(plant, P, 'carton');
    watch.run(160, () => {
      if (m.does !== 'takes' || !m.load) return;
      // Either another one comes to stand before it, or parked there while it made way for somebody.
      if (x > 20 && placeOf(plant, TRUCK).x > 1) Object.assign(other, { at: { x: 13 - x, y: 0, yaw: 0 }, way: null, speed: 0 });
      if (x < 20 && !docks.length) m.dock = DOCK;
      if (m.dock && docks.at(-1) !== m.dock) docks.push(m.dock);
    });
    expect([docks, watch.changed]).toEqual([[DOCK, 'dock-2'], 1]);
  });

  it('says so where there is no dock, or no way to one', () => {
    const [, truck] = DOCKED, wall = item('fence-1', 0, 0, 0, { height: '2', door: 'none' }, [[1, -6], [1, 6], [9, 6], [9, -6], [1, -6]]);
    const none = on(item(P, -3, -1.5, 0, OUT), truck, item(DOCK, 40, 0)), shut = on(item(P, -3, -1.5, 0, OUT), { ...truck, at: { x: -5, y: 2, yaw: 0 } }, DOCKED[0], wall);
    none.plant.refit(site(...none.plant.layout.site.items.filter((i) => i.id !== DOCK)));
    for (const { plant, watch } of [none, shut]) {
      fill(plant, P, 'carton');
      watch.run(40);
      expect([...watch.wrong, watch.changed]).toEqual([0]);
      expect((plant.memory(P) as PalletMemory).there).toBe(true);
    }
    expect([none, shut].map(({ plant }) => plant.says(TRUCK))).toEqual([{ state: 'blocked', text: 'Finds no loading dock' }, { state: 'blocked', text: 'Finds no way from Pallet to a dock' }]);
    // It doesn't drive there for nothing.
    expect(placeOf(shut.plant, TRUCK)).toEqual({ x: -5, y: 2, yaw: 0 });
  });
});

it('two trucks share the work: never the same pallet, and one at a time in the dock', () => {
  const { plant, watch } = on(item(P, -3, -2.5, 0, OUT), item('pallet-2', -5, 2, 0, { cartons: 1 }), ...DOCKED, item('truck-2', -1.5, -4.5, 0)), both = [TRUCK, 'truck-2'].map((id) => memoryOf(plant, id)), did = new Set<string>();
  fill(plant, P, 'carton');
  plant.on('pallet-2').forEach((g) => plant.drop(g));
  watch.run(200, () => {
    const [a, b] = both;
    expect([!!a.place && a.place === b.place, !!a.dock && a.dock === b.dock, a.in === DOCK && b.in === DOCK]).toEqual([false, false, false]);
    both.forEach((m, i) => m.place && did.add(`${i} ${m.place}`));
  });
  expect([did.size, watch.changed, ...watch.wrong]).toEqual([2, 2]);
});
