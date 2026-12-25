/** What a built robot really reaches is found on the stage, in the background. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { partsInfo } from '@/app/library/builder/parts';
import { watchReach } from '@/app/library/edit/reach';
import type { RobotSession } from '@/app/robots/session';
import { Store } from '@/app/state/store';
import type { StudioState } from '@/app/state/types';
import { reaching } from '@/core/build/checks/reach';
import { loadoutOf } from '@/core/build/choices';
import { type Parts, built, stageBuilt } from '../../../support/built';
import { pack } from '../../../support/pack';

afterEach(() => void vi.useRealTimers());

describe.skipIf(!pack)('on the stage', () => {
  /** What the table and the search say of the same robot, and the finding with the search. */
  async function compared(...parts: Parts) {
    const { store, s } = await stageBuilt(...parts), l = loadoutOf(s.recipe!, partsInfo(null))!;
    expect(store.state.reach).toBeNull();
    vi.advanceTimersByTime(200);
    const { found } = store.state.reach!, table = reaching(l).figure;
    for (const what of ['floor', 'table'] as const) for (const side of ['ahead', 'behind', 'left', 'right'] as const) {
      expect(found[what][side] ?? -1, `${what} ${side}`).toBeLessThanOrEqual(table[what][side] ?? -1);
    }
    return { found, table, says: reaching(l, found).finding?.text ?? null };
  }

  it('the B2 keeps a UR5e from the floor in front of it', async () => {
    const { found, table, says } = await compared('armor-unitree-b2', 'ur5e', 'parallel');
    expect(table.floor.ahead).toBeGreaterThan(0.1);
    expect(found.floor).toEqual({ ahead: null, behind: null, left: expect.any(Number), right: expect.any(Number) });
    expect(found.blocked).toEqual(['ahead']);
    expect(says).toBe('The ur5e reaches the floor beside the armor-unitree-b2, but not in front of it: the armor-unitree-b2 itself is in the way.');
  });

  it('a Husky leaves the same arm all it has in front and beside it', async () => {
    const { found, table, says } = await compared('armor-husky', 'ur5e', 'parallel');
    expect(found.floor).toEqual({ ...table.floor, behind: null });
    expect(found.table).toEqual(table.table);
    expect(says).toBeNull();
  });

  it.each([['armor-dobot-cr5', 'parallel', 0.02, 0.04], ['unitree_z1', null, 0.04, 0.07]] as const)('the lidar of the B2 costs the %s some of its reach over a table in front', async (arm, tool, least, most) => {
    const { found, table } = await compared('armor-unitree-b2', arm, tool), lost = table.table.ahead! - found.table.ahead!;
    expect(lost).toBeGreaterThan(least);
    expect(lost).toBeLessThan(most);
    expect([found.table.left, found.table.right]).toEqual([table.table.left, table.table.right]);
  });
});

describe.skipIf(!pack)('in the background', () => {
  let robot: RobotSession;
  beforeEach(async () => void (robot ??= await built('armor-unitree-b2', 'ur5e', 'parallel')));

  /** A few milliseconds a tick, as on the page, and what it has looked at so far. */
  function open(s: RobotSession = robot) {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('window', globalThis);
    const store = new Store({ sessionVersion: 0, reach: null, rendering: false } as unknown as StudioState), looks = vi.spyOn(robot.collision!, 'eachTouch');
    looks.mockClear();
    let now: RobotSession | null = s;
    watchReach(store, () => now);
    const arrive = (next: RobotSession | null = now) => {
      now = next;
      store.set({ sessionVersion: store.state.sessionVersion + 1 });
    };
    return { store, looks, arrive, leave: () => (now = null), all: () => vi.advanceTimersByTime(60_000) };
  }

  it('takes its time in small steps', () => {
    const { store, looks, arrive, all } = open();
    arrive();
    expect(looks).not.toHaveBeenCalled();
    let steps = 0;
    for (; !store.state.reach; steps++) vi.advanceTimersToNextTimer();
    expect(steps).toBeGreaterThan(4);
    const n = looks.mock.calls.length;
    all();
    expect(looks).toHaveBeenCalledTimes(n);
  });

  it('leaves a robot that has gone alone, also halfway', () => {
    const { store, looks, arrive, leave, all } = open();
    arrive();
    while (!looks.mock.calls.length) vi.advanceTimersToNextTimer();
    expect(store.state.reach).toBeNull();
    leave();
    const n = looks.mock.calls.length;
    all();
    expect(looks).toHaveBeenCalledTimes(n);
    expect(store.state.reach).toBeNull();
  });

  it('waits while a video is recorded', () => {
    const { store, looks, arrive, all } = open();
    store.set({ rendering: true });
    arrive();
    all();
    expect(looks).not.toHaveBeenCalled();
    store.set({ rendering: false });
    all();
    expect(store.state.reach!.found.blocked).toEqual(['ahead']);
  });

  it('looks once at a robot, and again at one with other parts', () => {
    const { store, looks, arrive, all } = open();
    arrive();
    all();
    const { reach } = store.state, n = looks.mock.calls.length;
    arrive({ ...robot, recipe: { ...robot.recipe!, load: 5 } });
    all();
    expect(store.state.reach).toBe(reach);
    expect(looks).toHaveBeenCalledTimes(n);
    arrive({ ...robot, recipe: { ...robot.recipe!, at: { x: 0.05, y: 0, yaw: 0 } } });
    all();
    expect(store.state.reach!.of).not.toBe(reach!.of);
  });

  it('asks nothing of a robot that is not built from parts', () => {
    const { store, looks, arrive, all } = open({ ...robot, recipe: undefined });
    arrive();
    all();
    expect(looks).not.toHaveBeenCalled();
    expect(store.state.reach).toBeNull();
  });
});
