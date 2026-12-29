/** A robot at work on the stage, from good to good. */
import { describe, expect, it, vi } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import type { Stop } from '@/core/site/robots/arm/types';
import { endOf } from '@/core/site/robots/arm/upright';
import { Planner } from '@/core/site/robots/work/planner';
import type { Worker as Carrier } from '@/core/site/robots/work/worker';
import type { Plant } from '@/core/site/run/plant';
import type { Item, Settings } from '@/core/site/types';
import { type Worker, armAt, away, feed, runs, staffed } from '../../../../support/site/arms';
import { chain, item } from '../../../../support/site/made';

const HERE = { x: 0, y: 0, yaw: 0 }, ACROSS = { from: 'belt-1', to: 'belt-2' };
const one = (items: Item[], set: Settings, arm?: Worker['arm']): Plant => staffed(items, { at: HERE, set, arm });
const robot = (plant: Plant) => plant.team.worker('main') as Carrier;

/** All that one says in so long, one after the other. */
function talk(plant: Plant, seconds: number, key = 'main'): string[] {
  const all: string[] = [];
  runs(plant, seconds, () => { const { state, text } = plant.team.says(key)!; if (all.at(-1) !== `${state}: ${text}`) all.push(`${state}: ${text}`); });
  return all;
}

describe('from a belt to another', () => {
  it('it brings one good after the other, each where its tool is on the way', () => {
    const plant = one([...feed(), ...away(2, 0.35, 0)], ACROSS), seen = new Set<string>();
    runs(plant, 60, () => {
      const { held, arm, q } = robot(plant);
      if (!held) return;
      seen.add(held.good.id);
      const [x, y] = applyTransform(arm.base, endOf(arm, q).p), { at } = held.good;
      expect(held.good.by).toBe('main');
      expect(Math.hypot(at.x - x, at.y - y)).toBeCloseTo(Math.hypot(held.hold.at[0], held.hold.at[1]), 6);
    });
    expect(seen.size).toBeGreaterThan(7);
    expect(plant.tally.went).toBeGreaterThan(4);
    expect(plant.tally.came - plant.tally.went).toBe(plant.goods.size);
  });

  it('says what it does and what it waits for', () => {
    expect(new Set(talk(one([...feed(), ...away(2, 0.35, 0)], ACROSS), 30))).toEqual(new Set(['waits: Looks for something to do', 'waits: Waits for something on Belt', 'waits: Waits for Belt', 'works: Brings a metal block to Belt 2']));
  });

  it('waits with what it has over a full belt, and goes on once there is room', () => {
    const plant = one([...feed(), item('belt-2', 0.8, 0, 0, { width: 0.3, height: 0.65, length: 0.6 })], ACROSS);
    expect(talk(plant, 60).at(-1)).toBe('blocked: Belt 2 is full');
    plant.drop(plant.on('belt-2').at(-1)!);
    expect(talk(plant, 12)).toContain('works: Brings a metal block to Belt 2');
  });
});

it('it swings to what it takes, wherever its tool points, where no other way leads there', () => {
  const { trip } = Planner.prototype, shut = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, from, to, load, asked) {
    return load.held || asked?.swings ? trip.call(this, from, to, load, asked) : null;
  });
  const plant = runs(one([...feed(), ...away(2, 0.35, 0)], ACROSS), 30);
  shut.mockRestore();
  expect(plant.tally.of('main').parts).toBeGreaterThan(2);
});

it('it waits above what it takes things from, but not where the next full pallet comes down', () => {
  // An arm that can't get high above it.
  const { stops } = Planner.prototype, cut = new Map<Stop, Stop>(), low = vi.spyOn(Planner.prototype, 'stops').mockImplementation(function (this: Planner, ...asked) {
    const up = (q: readonly number[]) => endOf(this.arm, q).p[2];
    return stops.apply(this, asked)?.map((stop) => {
      if (!cut.has(stop)) cut.set(stop, { ...stop, out: stop.out.filter((q) => up(q) < up(stop.out[0]) + 0.12) });
      return cut.get(stop)!;
    });
  });
  const cups: Worker['arm'] = { grip: { min: 0, max: 0, takes: 'top', cups: [[0, 0, 0.04]] } }, stage = [item('pallet-1', 0, 0.65, Math.PI / 2, { load: 'parcel', parcels: 3 }), ...away(1, 0.4, -0.3)];
  /** Whether it waits as it began once it has taken one that lies right on the pallet. */
  const waits = (...more: Item[]) => {
    const plant = runs(one([...stage, ...more], { from: 'pallet-1', to: 'belt-1' }, cups), 0.1);
    for (const good of plant.on('pallet-1')) if (good.at.z > 0.2) plant.drop(good);
    for (let i = 0; i < 80 && !robot(plant).held; i++) runs(plant, 0.1);
    const { held, arm, rest } = robot(plant) as unknown as { held: object | null; arm: Carrier['arm']; rest: Stop };
    expect(held).not.toBeNull();
    return rest.out[0].every((v, i) => v === arm.ready[i]);
  };
  try {
    expect([waits(), waits(item('truck-1', 5, 5), item('dock-1', 9))]).toEqual([false, true]);
  } finally {
    low.mockRestore();
  }
});

it('a machine is loaded, started once the arm is out of it, and emptied before the next part goes in', () => {
  const plant = one([...feed(), ...away(2, 0.4, 0.5), item('press-1', 0, -0.85, Math.PI / 2, { cycle: 17 })], { from: 'belt-1', at: 'press-1', to: 'belt-2' }, { up: 0.4 }), all = talk(plant, 80);
  expect(all.filter((s) => s.startsWith('works')).slice(0, 4)).toEqual(['works: Loads Press', 'works: Unloads Press', 'works: Loads Press', 'works: Unloads Press']);
  expect(plant.tally.went).toBeGreaterThan(0);
  expect([...plant.goods.values()].filter((g) => g.on === 'belt-2').every((g) => g.done.length === 1)).toBe(true);
});

describe('what it can’t do it says', () => {
  const heavy = { up: 0.5, lifts: 0.5 }, cartons = chain({ x: -1.7, y: 0.55, yaw: 0 }, ['infeed-1', { every: 5 }], ['belt-1', { length: 1.2 }]);
  it.each<[string, Item[], Settings, Worker['arm']?]>([
    ['blocked: A metal block is too heavy for it', [...feed(), ...away(2, 0.35, 0)], ACROSS, heavy],
    ['blocked: Its tool can’t hold a carton', [...cartons, ...away(2, 0.35, 0)], ACROSS],
    ['blocked: Has nowhere to take things from', away(2, 0.35, 0), { to: 'belt-2' }],
    ['blocked: Has nowhere to put things', feed(), { from: 'belt-1' }],
    ['blocked: Can’t reach Belt 2', [...feed(), ...away(2, 2.2, 0)], ACROSS],
    ['blocked: Can’t reach Belt', [...feed().map((i) => ({ ...i, at: { ...i.at, x: i.at.x - 1 } })), ...away(2, 0.35, 0)], ACROSS],
  ])('%s', (said, items, set, arm) => expect(talk(one(items, set, arm), 22).at(-1)).toBe(said));

  it('only after it has looked for a way for a while, but at once where nothing of it is in reach', () => {
    expect(talk(one([...feed(), ...away(2, 1.1, 0)], ACROSS), 22).slice(-2)).toEqual(['waits: Looks for a way', 'blocked: Can’t reach Belt 2']);
    expect(talk(one([...feed(), ...away(2, 2.2, 0)], ACROSS), 1.5)).toEqual(['waits: Looks for something to do', 'blocked: Can’t reach Belt 2']);
  });
});

it('with something in its hand and no way on, it doesn’t blame another robot that isn’t there', () => {
  const { trip } = Planner.prototype;
  let shut = false;
  const spy = vi.spyOn(Planner.prototype, 'trip').mockImplementation(function (this: Planner, from, to, load, asked) {
    const leg = trip.call(this, from, to, load, asked);
    return shut && load.held ? null : leg;
  });
  const plant = one([...feed(), ...away(2, 0.35, 0)], ACROSS);
  runs(plant, 20, () => { shut ||= !!robot(plant).wants; });
  spy.mockRestore();
  expect(robot(plant).held?.good.what).toBe('blank');
  expect(plant.team.says('main')).toMatchObject({ state: 'blocked', text: 'Finds no way to Belt 2' });
});

describe('two at the end of one belt', () => {
  const two = (far: number) => staffed([...feed(8), ...away(2, 0.35, 0), ...away(3, far, 1)], { at: HERE, set: ACROSS }, { at: { ...HERE, y: 1 }, set: { from: 'belt-1', to: 'belt-3' } });

  it('take turns: what comes next is for whoever has waited longer', () => {
    const plant = runs(two(0.35), 130), [one, other] = ['main', 'r2'].map((key) => plant.tally.of(key).parts);
    expect(one + other).toBeGreaterThan(12);
    expect(Math.abs(one - other)).toBeLessThanOrEqual(1);
  });

  it('go on when one of them can’t, which keeps saying why while the other takes it all', () => {
    const plant = runs(two(1.1), 40), { parts } = plant.tally.of('main');
    expect(talk(plant, 40, 'r2')).toEqual(['blocked: Can’t reach Belt 3']);
    expect(plant.tally.of('main').parts).toBeGreaterThanOrEqual(parts + 4);
  });

  it.each<[string, (plant: Plant) => void]>([
    ['what it couldn’t reach comes nearer', (plant) => plant.refit(two(0.35).layout.site)],
    ['it is told to do something else', (plant) => { const { site } = plant.layout, [main, r2] = site.robots!; plant.refit({ ...site, robots: [main, { ...r2, set: ACROSS }] }); }],
    ['it is put down anew', (plant) => plant.team.seat('r2', armAt({ ...HERE, y: 1 }, { up: 0.5 }))],
  ])('and looks again when %s', (_, changes) => {
    const plant = runs(two(1.1), 40);
    expect(plant.team.says('r2')!.state).toBe('blocked');
    changes(plant);
    runs(plant, 1.2);
    expect(talk(plant, 3, 'r2').filter((says) => says.startsWith('blocked'))).toEqual([]);
  });
});

describe('when the stage changes', () => {
  /** With something in its hand. */
  const busy = () => {
    const plant = one([...feed(), ...away(2, 0.35, 0)], ACROSS);
    while (!robot(plant).held) runs(plant, 0.1);
    return plant;
  };

  it('it finishes what it is at, and then does what it is told now', () => {
    const plant = busy(), { site } = plant.layout, { good } = robot(plant).held!;
    plant.refit({ ...site, items: [...site.items, item('belt-3', 0.8, -0.35, 0, { width: 0.3, height: 0.65, length: 1.4 })], robots: [{ ...site.robots![0], set: { ...ACROSS, to: 'belt-3' } }] });
    while (good.by) runs(plant, 0.1);
    expect(good.on).toBe('belt-2');
    runs(plant, 10);
    expect(plant.on('belt-3').length).toBeGreaterThan(0);
  });

  it('it holds on to it where that is gone', () => {
    const plant = busy(), { site } = plant.layout;
    plant.refit({ ...site, items: site.items.filter((i) => i.id !== 'belt-2' && i.id !== 'outfeed-2') });
    runs(plant, 10);
    expect(plant.team.says('main')!.text).toBe('Has nowhere to put what it holds');
    expect(robot(plant).held).not.toBeNull();
  });
});
