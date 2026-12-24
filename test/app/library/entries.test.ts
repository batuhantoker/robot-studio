/** Robots built from parts, as the library lists and keeps them. */
import { describe, expect, it, vi } from 'vitest';
import type { Catalog, CatalogRobot } from '@/app/robots/catalog';
import type { RobotBuild } from '@/core/build/recipe';

const memory = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => memory.get(k) ?? null, setItem: (k: string, v: string) => void memory.set(k, v) });
const { buildEntries, buildTitle, partsEntry, shortTitle } = await import('@/app/library/entries');
const { loadMine } = await import('@/app/library/storage');
const { persist } = await import('@/app/controller/studio/library-actions');

const robot = (id: string, title: string, vendor: string, extra: Partial<CatalogRobot> = {}) => ({ id, title, vendor, maker: vendor, dof: 6, license: { spdx: 'MIT' }, ...extra }) as CatalogRobot;
const catalog = {
  robots: [
    robot('armor-husky', 'Clearpath Husky', 'Clearpath Robotics', { category: 'mobile', joints_total: 4, dof: 1 }), robot('ur5e', 'Universal Robots UR5e', 'Universal Robots'),
    robot('franka_panda', 'Franka Emika Panda', 'Franka Robotics', { dof: 7 }), robot('armor-spot', 'Boston Dynamics Spot', 'Boston Dynamics', { category: 'legged', license: { spdx: null } as CatalogRobot['license'] }),
  ],
} as Catalog;
const build: RobotBuild = { base: 'armor-husky', arm: 'ur5e', tool: 'parallel', at: { x: 0.1, y: 0, yaw: 0 }, load: 2 };

describe('robots built from parts in the library', () => {
  it('go by their parts, without the makers', () => {
    expect(catalog.robots.map(shortTitle)).toEqual(['Husky', 'UR5e', 'Panda', 'Spot']);
    expect(buildTitle(build, catalog)).toBe('Husky + UR5e');
    expect(shortTitle(robot('x', 'Kobuki', 'Kobuki'))).toBe('Kobuki');
  });

  it('say what they are made of', () => {
    expect(partsEntry({ id: 'mine:1', title: 'Porter', build }, catalog)).toMatchObject({
      title: 'Porter', group: 'mine', subtitle: 'Husky · UR5e · parallel gripper', dof: 10, chainDof: 6, category: 'mobile', localOnly: false, build,
    });
    // An arm's own gripper goes before a tool chosen for the arm before it, and one part kept on this machine keeps the whole there.
    expect(partsEntry({ id: 'mine:2', title: 'x', build: { ...build, base: 'armor-spot', arm: 'franka_panda' } }, catalog)).toMatchObject({ subtitle: 'Spot · Panda · Franka Hand', category: 'legged', localOnly: true });
  });

  it('come back after a reload, also while the catalog can’t be read', () => {
    persist(buildEntries(catalog, [{ id: 'mine:1', title: 'Porter', build }]));
    expect(loadMine()).toEqual([{ id: 'mine:1', title: 'Porter', build }]);
    const offline = buildEntries(null, loadMine());
    expect(offline[0]).toMatchObject({ id: 'mine:1', title: 'Porter', build });
    persist(offline);
    expect(loadMine()).toEqual([{ id: 'mine:1', title: 'Porter', build }]);
  });

  it('are left out when what was saved makes no sense', () => {
    memory.set('robot-studio.mine.v1', JSON.stringify([{ id: 'a', title: 'x', build: { base: 'armor-husky' } }, { id: 'b', build }, { id: 'c' }]));
    expect(loadMine()).toEqual([{ id: 'b', title: 'Robot', build }]);
  });
});
