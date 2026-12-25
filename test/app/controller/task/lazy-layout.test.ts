/** Loading a robot must not search for spots: that can take seconds, and it waits for Pick & place, in slices. Spots moved by hand stay. */
import fs from 'node:fs';
import { BoxGeometry, Mesh } from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskController } from '@/app/controller/task/controller';
import { arrange, arrangeSteps, taskSetup } from '@/app/controller/task/setup';
import type { Studio } from '@/app/controller/studio/studio';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { Store } from '@/app/state/store';
import type { StudioState, TaskState } from '@/app/state/types';
import { parseRobot } from '@/core/robot/schema/parse';
import type { Prop } from '@/scene/stage/environment';

vi.mock('@/scene/overlays/task-pads', () => ({
  TaskPads: class {
    group = {};
    gizmo = { axis: null, dragging: false, getHelper: () => ({ visible: false }) };
    show() {}
    setReach() {}
    setSpots() {}
  },
}));
vi.mock('@/scene/task/prop', () => ({ TaskProp: class { group = {}; set() {} place() {} } }));
vi.mock('@/scene/task/stands', () => ({ TaskStands: class { group = {}; set() {} } }));
vi.mock('@/app/controller/task/floor-click', () => ({ bindFloorClicks: () => {} }));
vi.mock('@/app/controller/task/reach-job', () => ({ reachJob: () => () => {} }));
vi.mock('@/app/controller/task/setup', async (actual) => {
  const real = await actual<typeof import('@/app/controller/task/setup')>();
  return { ...real, arrange: vi.fn(real.arrange), arrangeSteps: vi.fn(real.arrangeSteps) };
});

vi.stubGlobal('window', globalThis);

const preset = (path: string) => JSON.parse(fs.readFileSync(new URL(`../../../../presets/${path}.json`, import.meta.url), 'utf8'));

/** `loose` parts lie about, of the setting or, once it is `built`, of the stage the user made. */
function bench(session: RobotSession, loose: Prop[] = [], built = false) {
  const store = new Store({ mode: 'pose', playing: false, focus: 0, sessionVersion: 0, task: { pick: null, place: null, moving: 'pick' } } as unknown as StudioState);
  const studio = {
    store,
    session,
    bus: { on: () => {} },
    overlays: { effectors: { group: { children: [] } } },
    viewport: { overlay: { add: () => {} }, stage: { root: { add: () => {} } }, props: () => ({ all: () => loose, suit: () => {} }), supportBelow: () => -Infinity, site: { visible: built } },
  } as unknown as Studio;
  const task = new TaskController(studio);
  return { store, studio, task, load: async () => { store.set({ sessionVersion: store.state.sessionVersion + 1 }); await new Promise((r) => setTimeout(r, 5)); } };
}

describe('the layout search', () => {
  beforeEach(() => void vi.mocked(arrangeSteps).mockClear());

  it('does not run when a robot loads, and runs once on entering Pick & place', async () => {
    const s = await sessionFromSpec('iiwa14', 'iiwa14', parseRobot(preset('studio/iiwa14')));
    const { store, task, load } = bench(s);
    await load();
    expect(arrange).not.toHaveBeenCalled();
    expect(arrangeSteps).not.toHaveBeenCalled();
    expect(task.available()).toBe(true);
    expect(task.clip).toBeNull();
    const shown = new Set<string>();
    const watch = setInterval(() => shown.add(task.status().text), 1);
    store.set({ mode: 'task' });
    expect(task.status().busy).toBe(true);
    await vi.waitFor(() => expect(task.clip).not.toBeNull(), { timeout: 20_000, interval: 20 });
    clearInterval(watch);
    expect([...shown].filter((text) => /Place both/.test(text))).toEqual([]);
    expect(arrangeSteps).toHaveBeenCalledTimes(1);
    expect(task.status().bad).toBe(false);
    store.set({ mode: 'pose' });
    store.set({ mode: 'task' });
    expect(arrangeSteps).toHaveBeenCalledTimes(1);
    s.dispose();
  }, 60_000);

  it('finds the same spots the whole search does', async () => {
    const s = await sessionFromSpec('panda', 'panda', parseRobot(preset('studio/panda')));
    const { store, task, load } = bench(s);
    await load();
    store.set({ mode: 'task' });
    await vi.waitFor(() => expect(task.clip).not.toBeNull(), { timeout: 20_000, interval: 20 });
    const whole = arrange(taskSetup(s, 0)!);
    expect([store.state.task.pick, store.state.task.place]).toEqual(whole.spots);
    expect(task.setup!.surfaceZ).toBe(whole.setup.surfaceZ);
    s.dispose();
  }, 60_000);

  it('hands the page back between slices, and says why a robot has no layout', async () => {
    const s = await sessionFromSpec('original_4dof', '4-DOF Arm', { ...parseRobot(preset('serial-arm/original_4dof')), design: {} });
    const { store, task, load } = bench(s);
    await load();
    let ticks = 0;
    const beat = setInterval(() => ticks++, 0);
    store.set({ mode: 'task' });
    await vi.waitFor(() => expect(task.status().busy).toBeUndefined(), { timeout: 40_000, interval: 20 });
    clearInterval(beat);
    expect(ticks).toBeGreaterThan(20);
    expect(task.status().text).toMatch(/No floor or stand height/);
    expect(task.status().bad).toBe(true);
    s.dispose();
  }, 60_000);

  it('stops when its session is replaced, before that model is freed', async () => {
    const s = await sessionFromSpec('original_4dof', '4-DOF Arm', { ...parseRobot(preset('serial-arm/original_4dof')), design: {} });
    const { store, studio, task, load } = bench(s);
    await load();
    store.set({ mode: 'task' });
    await new Promise((r) => setTimeout(r, 30));
    (studio as { session: RobotSession | null }).session = null;
    const probe = vi.spyOn(s.collision!, 'hit');
    await new Promise((r) => setTimeout(r, 60));
    expect(probe).not.toHaveBeenCalled();
    expect(task.status().busy).toBe(true);
    s.dispose();
  }, 60_000);
});

it('lets go of its cycle the moment another robot is there, before a frame plays it on that one', async () => {
  const s = await sessionFromSpec('panda', 'panda', parseRobot(preset('studio/panda'))), { store, studio, task, load } = bench(s);
  await load();
  store.set({ mode: 'task' });
  await vi.waitFor(() => expect(task.clip).not.toBeNull(), { timeout: 20_000, interval: 20 });
  Object.assign(studio, { session: null });
  const loaded = load();
  expect(task.clip).toBeNull();
  expect(task.status().busy).toBe(true);
  await loaded;
  s.dispose();
}, 60_000);

it('starts from a loose part of the setting, but leaves the goods of a stage that was built where they are', async () => {
  const pick = async (built: boolean) => {
    const s = await sessionFromSpec('panda', 'panda', parseRobot(preset('studio/panda'))), object = new Mesh(new BoxGeometry(0.05, 0.05, 0.05));
    object.position.set(0.45, 0.2, 0.025);
    const { store, task, load } = bench(s, [{ object, label: 'Block', size: [0.05, 0.05, 0.05] }], built);
    await load();
    store.set({ mode: 'task' });
    await vi.waitFor(() => expect(task.clip).not.toBeNull(), { timeout: 20_000, interval: 20 });
    s.dispose();
    const [x, y] = store.state.task.pick!;
    return Math.hypot(x - 0.45, y - 0.2) < 1e-6;
  };
  expect([await pick(false), await pick(true)]).toEqual([true, false]);
}, 60_000);

describe('spots moved by hand', () => {
  /** Moved, then back in Pick & place after a visit to a robot that can't pick anything. */
  async function visited(kept: (task: TaskState) => TaskState) {
    const s = await sessionFromSpec('panda', 'panda', parseRobot(preset('studio/panda'))), { store, studio, task, load } = bench(s);
    const laidOut = () => vi.waitFor(() => expect(task.clip).not.toBeNull(), { timeout: 20_000, interval: 20 });
    await load();
    store.set({ mode: 'task' });
    await laidOut();
    const first = store.state.task, [x, y, z] = first.pick!, mine = { ...first, pick: [x - 0.02, y + 0.03, z] as [number, number, number] };
    const bare = await sessionFromSpec('planar_3r', 'planar_3r', parseRobot(preset('studio/planar_3r')));
    Object.assign(studio, { session: bare });
    store.set({ mode: 'pose', task: { pick: null, place: null, moving: 'pick' } });
    await load();
    expect(task.available()).toBe(false);
    Object.assign(studio, { session: s });
    store.set({ task: kept(mine) });
    await load();
    store.set({ mode: 'task' });
    await laidOut();
    for (const robot of [s, bare]) robot.dispose();
    return { first, mine, now: store.state.task };
  }

  it('are kept', async () => {
    const { mine, now } = await visited((task) => task);
    expect(now).toEqual(mine);
  }, 60_000);

  it('are found anew on a stage saved before their height was', async () => {
    const { first, now } = await visited(({ z: _, ...task }) => task);
    expect(now).toEqual(first);
  }, 60_000);
});
