/** How a robot decides to bring something: by which way, and that it leaves it where it is when there is none. */
import { describe, expect, it, vi } from 'vitest';
import { newGood } from '@/core/site/goods';
import type { Leg, Stop } from '@/core/site/robots/arm/types';
import type { JobSet } from '@/core/site/robots/fields';
import type { Load } from '@/core/site/robots/moves/held';
import { choose, errandFor } from '@/core/site/robots/work/errand';
import type { Planner } from '@/core/site/robots/work/planner';
import { Plant } from '@/core/site/run/plant';
import type { Pose } from '@/core/site/types';
import { armAt, away, feed } from '../../../../support/site/arms';
import { item, site } from '../../../../support/site/made';

const TURN = 2 * Math.PI, plant = new Plant(site(...feed(), ...away(2, 0.4, 0.5))), arm = armAt({ x: 0, y: 0, yaw: 0 }), lies: Pose = { x: -0.5, y: 0.5, z: 0.65, yaw: 0 }, goes: Pose = { x: 0.6, y: 0.5, z: 0.65, yaw: 0 };
const stop = (first: number, last = 0): Stop => ({ out: [[first, 0, 0, 0, 0, 0, last]], lean: 0 }), HERE = stop(0), firstOf = (s: Stop) => s.out[0][0];

/** One that gets at everything, also with its first and last joints a whole turn further, and finds the ways that `is` says. */
function thinks(is: (from: Stop, to: Stop, load: Load, swings: boolean) => boolean): Planner {
  const all = (first: number) => [0, 1].flatMap((a) => [0, 1].map((b) => stop(first + a * TURN, b * TURN))), picks = all(-1), puts = all(1.5);
  return { arm, far: 1, misses: () => false, stops: (_: string, { x }: Pose) => (x < 0 ? picks : puts), trip: (from: Stop, to: Stop, load: Load, { swings = false } = {}): Leg | null => (is(from, to, load, swings) ? { time: 1, at: () => [] } as unknown as Leg : null) } as unknown as Planner;
}

const asks = (planner: Planner) => errandFor({ plant, planner, here: HERE, left: null, passes: () => true }, { from: 'belt-1', to: 'belt-2', text: () => 'Brings it' }, newGood('blank', 'b'), lies, [goes]);

describe('a robot that could bring something', () => {
  it('takes the shortest way there is', () => {
    const next = asks(thinks(() => true));
    expect(next).toMatchObject({ from: 'belt-1', to: 'belt-2', text: 'Brings it', at: goes });
    if (!next || !('go' in next)) throw new Error('no way');
    expect([firstOf(next.pick), firstOf(next.put)]).toEqual([-1, 1.5]);
  });

  it('leaves it where it is when it gets there, but finds no way to bring it', () => {
    expect(asks(thinks((_from, _to, { held }) => !held))).toEqual({ state: 'blocked', text: 'Finds no way from Belt to Belt 2', passing: true, elsewhere: true });
    expect(asks(thinks((_from, _to, { held }, swings) => !held && swings))).toMatchObject({ passing: true });
  });

  it('goes there with its tool any way where it can’t keep it straight', () => {
    expect(asks(thinks((_from, _to, { held }, swings) => !!held || swings))).toHaveProperty('go');
  });

  it('turns the other way round where the short one is shut, however many ways are much like that', () => {
    const next = asks(thinks((from, to, { held }) => !held || Math.abs(firstOf(to) - firstOf(from)) > Math.PI));
    if (!next || !('go' in next)) throw new Error('no way');
    expect(firstOf(next.put) - firstOf(next.pick)).toBeCloseTo(2.5 - TURN, 6);
  });
});

describe('a robot that finds no place to put something', () => {
  /** One that gets at what lies before it, and as far as `x` on the other side. */
  const upTo = (x: number): Planner => ({ ...thinks(() => true), stops: (_: string, at: Pose) => (at.x < 0 ? [stop(-1)] : at.x < x ? [stop(1.5)] : []) } as unknown as Planner);

  it('waits for room where it gets to a conveyor, but only to places that are taken just now', () => {
    expect(asks(upTo(0.5))).toEqual({ state: 'waits', text: 'Waits for room on Belt 2', room: true });
    expect(asks(upTo(0.3))).toMatchObject({ state: 'blocked', text: 'Can’t reach Belt 2', elsewhere: true });
  });

  it('says why it can’t bring the first of them, not that it can’t get to where one behind it would fit', () => {
    const plant = new Plant(site(item('bench-1', -0.5, 0.5), item('bench-2', 0.9, 0.5))), [, behind] = [0, 0.4].map((y) => plant.make('blank', 'bench-1', { x: 0, y, z: 0.85, yaw: 0 }));
    plant.make('blank', 'bench-2', { x: 0, y: 0, z: 0.85, yaw: 0 });
    vi.spyOn(plant, 'places').mockImplementation((good) => (good === behind ? [goes] : []));
    expect(choose({ plant, planner: upTo(0), here: HERE, left: null, passes: () => true, set: { from: 'bench-1', at: '', to: 'bench-2', on: '' } as JobSet, stateOf: () => 'lies' })).toMatchObject({ state: 'waits', text: 'Waits for room on Workbench 2' });
  });
});
