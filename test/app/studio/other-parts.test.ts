/** A robot given another arm starts from that arm's home, whatever happens before it has loaded. */
import { afterEach, expect, it, vi } from 'vitest';
import type { CatalogRobot } from '@/app/library/catalog';
import type { RobotBuild } from '@/core/build/recipe';

vi.mock('@/app/library/catalog', async (original) => {
  const robots = ['armor-husky', 'ur5e', 'armor-doosan-m1013'].map((id) => ({ id, title: id, maker: 'x', dof: 6, files: [], license: { spdx: 'MIT' } })) as unknown as CatalogRobot[];
  return { ...(await original<object>()), catalog: () => ({ robots }), loadCatalog: async () => ({ robots }) };
});
/** Stand-ins with as many joints as each other; their homes tell them apart. */
vi.mock('@/app/robots/load/from-build', async () => {
  const { sessionFromSpec } = await import('@/app/robots/load/from-spec'), { PRESETS } = await import('@/app/library/presets/load');
  const { spec } = PRESETS.find((p) => p.id === 'ur5e')!;
  return {
    sessionFromBuild: async (id: string, title: string, { arm }: RobotBuild) => {
      const s = await sessionFromSpec(id, title, spec);
      return { ...s, home: s.home.map((v) => (arm === 'ur5e' ? v : v + 0.5)) };
    },
  };
});
const { openStudio } = await import('../../support/studio');

const build: RobotBuild = { base: 'armor-husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 };

/** One of my own in control beside another robot, bent by hand. */
async function bent(...others: string[]) {
  const open = await openStudio('ur5e', ...others), { studio, store, settle } = open, id = studio.builds.add(build);
  await settle();
  const home = [...studio.session!.home], bend = () => store.set({ q: store.state.q.map((v) => v + 0.2) });
  bend();
  const later = async () => {
    vi.advanceTimersByTime(150);
    await settle();
  };
  const atNewHome = () => {
    expect(studio.session!.home[0]).toBeCloseTo(home[0] + 0.5);
    expect(store.state.q).toEqual(studio.session!.home);
  };
  return { ...open, id, bend, later, atNewHome };
}

afterEach(() => void vi.useRealTimers());

it('moved on the deck before it has loaded', async () => {
  const { studio, id, hold, later, atNewHome } = await bent(), slow = hold(id);
  studio.builds.change({ arm: 'armor-doosan-m1013' });
  await later();
  studio.builds.change({ at: { x: 0.1, y: 0, yaw: 0 } });
  await later();
  await slow.arrive();
  atNewHome();
});

it('left for another one on the stage before it has loaded', async () => {
  const { studio, settle, id, hold, later, atNewHome } = await bent('planar_3r'), slow = hold(id);
  studio.builds.change({ arm: 'armor-doosan-m1013' });
  await later();
  studio.take('r2');
  await slow.arrive();
  studio.take('main');
  await settle();
  atNewHome();
});

it('left for one of the library, and picked again before either has loaded', async () => {
  const { studio, store, id, hold, later, atNewHome } = await bent(), slow = hold(id), other = hold('planar_3r'), fit = vi.spyOn(studio.viewport, 'fit');
  studio.builds.change({ arm: 'armor-doosan-m1013' });
  store.set({ activeId: 'preset:planar_3r' });
  await later();
  store.set({ activeId: id });
  await later();
  await slow.arrive();
  await other.arrive();
  atNewHome();
  expect(fit).toHaveBeenCalledOnce();
});

it('standing on the stage twice, both of them', async () => {
  const { studio, settle, id, bend, later, atNewHome } = await bent();
  studio.addRobot(id);
  await settle();
  bend();
  studio.take('main');
  await settle();
  studio.builds.change({ arm: 'armor-doosan-m1013' });
  await later();
  atNewHome();
  studio.take('r2');
  await settle();
  atNewHome();
});
