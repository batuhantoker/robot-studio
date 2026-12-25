/** What built robots are called. */
import { describe, expect, it } from 'vitest';
import { givenName, partsName } from '@/app/library/builder/names';
import type { Catalog } from '@/app/library/catalog';
import type { RobotBuild } from '@/core/build/recipe';

const catalog = { robots: ['Husky', 'UR5e'].map((title) => ({ id: title.toLowerCase(), title, maker: 'x' })) } as Catalog;
const build: RobotBuild = { base: 'husky', arm: 'ur5e', tool: null, at: { x: 0, y: 0, yaw: 0 }, load: 1 };

describe('the name of a built robot', () => {
  it('is that of its parts, numbered where it is taken', () => {
    expect(partsName(build, catalog, [])).toBe('Husky + UR5e');
    expect(partsName(build, catalog, ['Husky + UR5e', 'Porter'])).toBe('Husky + UR5e 2');
    expect(partsName(build, catalog, ['Husky + UR5e', 'Husky + UR5e 2'])).toBe('Husky + UR5e 3');
  });

  it('is its own only when someone gave it one', () => {
    for (const name of ['Husky + UR5e', 'Husky + UR5e 12']) expect(givenName(name, build, catalog)).toBeNull();
    for (const name of ['Porter', 'Husky', 'Husky + UR5e two', 'Husky + UR5e 2b', 'Husky + UR5e2']) expect(givenName(name, build, catalog)).toBe(name);
  });
});
