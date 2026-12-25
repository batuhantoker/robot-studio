/** The lists a robot's parts are chosen from, on made-up figures for real arms. */
import { describe, expect, it, vi } from 'vitest';
import type { Catalog, CatalogRobot } from '@/app/library/catalog';
import type { ArmPart, BasePart } from '@/core/build/parts/types';
import type { RobotBuild } from '@/core/build/recipe';
import { ARM, CART, arm, base, rating } from '../../../core/build/checks/parts';

const BASES: Record<string, BasePart> = { cart: CART, small: base({ size: [0.2, 0.2] }, rating(8, 4)), away: CART };
const ARMS: Record<string, ArmPart> = { ur5e: ARM, franka_panda: arm({}, { ...rating(18, 3), note: 'With its hand.' }), giant: arm({ radius: 0.35 }, rating(400, null)) };
vi.mock('@/core/build/parts/table', () => ({
  BASE_IDS: Object.keys(BASES), ARM_IDS: Object.keys(ARMS), basePart: (id: string) => BASES[id] ?? null, armPart: (id: string) => ARMS[id] ?? null,
}));
const { NO_TOOL, firstChoice, partCards, partRows, roleOf, searched } = await import('@/app/library/builder/parts');

const robot = (id: string, title: string, vendor: string, tags: string[] = []) => ({ id, title, vendor, tags, license: { spdx: 'MIT' } }) as unknown as CatalogRobot;
const catalog = { robots: [
  robot('giant', 'Titan 9', 'Atlas'), robot('ur5e', 'UR5e', 'Universal Robots'), robot('franka_panda', 'Panda', 'Franka Robotics'),
  robot('small', 'Beetle', 'Acme', ['quadruped']), robot('cart', 'Trolley', 'Acme'),
] } as Catalog;
const build: RobotBuild = { base: 'cart', arm: 'ur5e', tool: 'parallel', at: { x: 0, y: 0, yaw: 0 }, load: 1 };
const names = (rows: { name: string }[]) => rows.map((r) => r.name);

describe('the parts of a robot', () => {
  it('show who makes them and the figures that matter', () => {
    const { base: b, arm: a, tool } = partCards(build, catalog);
    expect(b).toMatchObject({ name: 'Trolley', detail: 'Acme', weight: '50 kg', size: '60 × 40 cm' });
    expect(a).toMatchObject({ name: 'UR5e', detail: 'Universal Robots', weight: '12 kg', size: '0.90 m' });
    expect(tool.name).toBe('Parallel gripper');
    expect(tool.weight).toMatch(/^[\d.]+ kg$/);
  });

  it('leave a figure empty that nobody states, and carry the maker’s note', () => {
    expect(partCards({ ...build, arm: 'giant' }, catalog).arm.weight).toBe('');
    expect(partCards({ ...build, arm: 'franka_panda' }, catalog).arm).toMatchObject({ source: 'made up', note: 'With its hand.' });
  });

  it('name the gripper an arm comes with in place of the chosen tool', () => {
    expect(partCards({ ...build, arm: 'franka_panda' }, catalog).tool).toMatchObject({ id: NO_TOOL, name: 'Franka Hand', detail: 'Comes with the arm', weight: '' });
    expect(partCards({ ...build, tool: null }, catalog).tool).toMatchObject({ id: NO_TOOL, name: 'No tool' });
  });
});

describe('the list for a part', () => {
  it('starts with those that work and says why the rest don’t', () => {
    const rows = partRows('arm', build, catalog);
    expect(names(rows)).toEqual(['Panda', 'UR5e', 'Titan 9']);
    expect(rows.map((r) => r.why)).toEqual([null, null, 'Too heavy']);
    expect(rows[0].patch).toEqual({ arm: 'franka_panda' });
  });

  it('has only the parts of this library', () => {
    expect(names(partRows('base', build, catalog))).toEqual(['Trolley', 'Beetle']);
    expect(partRows('base', build, null)).toEqual([]);
  });

  it('ends the tools with none at all', () => {
    const rows = partRows('tool', build, catalog);
    expect(rows.at(-1)).toMatchObject({ id: NO_TOOL, patch: { tool: null } });
    expect(rows.find((r) => r.id === 'suction')!.patch).toEqual({ tool: 'suction' });
  });

  it('is searched by name, maker and sort, in any order', () => {
    const arms = partRows('arm', build, catalog), bases = partRows('base', build, catalog);
    expect(names(searched(arms, ' robots  ur5'))).toEqual(['UR5e']);
    expect(names(searched(bases, 'QUADRUPED'))).toEqual(['Beetle']);
    expect(searched(arms, 'crane')).toEqual([]);
    expect(searched(arms, '')).toHaveLength(3);
  });
});

describe('the lists of a robot that is for something', () => {
  const suits = (part: 'base' | 'arm' | 'tool', of: Partial<RobotBuild>) => partRows(part, { ...build, ...of }, catalog).map((r) => [r.id, r.suits]);

  it('begin with the tools for it, the usual one first, and keep all others', () => {
    const rows = suits('tool', { purpose: 'deburr' });
    expect(rows[0]).toEqual(['spindle', true]);
    expect(rows.at(-1)).toEqual([NO_TOOL, false]);
    expect(rows.map(([, does]) => does)).toEqual(rows.map(([, does]) => does).sort().reverse());
    expect(rows).toHaveLength(partRows('tool', build, catalog).length);
  });

  it('put an arm that can do it before one that only fits', () => {
    // The Panda has a hand of its own in place of the sander.
    expect(suits('arm', { purpose: 'sand', tool: 'sander' })).toEqual([['ur5e', true], ['franka_panda', false], ['giant', false]]);
    expect(suits('arm', { purpose: 'pick' }).slice(0, 2)).toEqual([['franka_panda', true], ['ur5e', true]]);
  });

  it('say nothing of it for a base, or while nobody said what the robot is for', () => {
    expect(suits('base', { purpose: 'sand' }).every(([, does]) => does === null)).toBe(true);
    expect([...suits('arm', {}), ...suits('tool', {})].every(([, does]) => does === null)).toBe(true);
  });
});

describe('beginning a robot', () => {
  it('keeps the part it starts from and opens the list for its partner', () => {
    expect(firstChoice('franka_panda', catalog)).toMatchObject({ open: 'base', build: { base: 'cart', arm: 'franka_panda' } });
    expect(firstChoice('small', catalog)).toMatchObject({ open: 'arm', build: { base: 'small' } });
    expect(firstChoice(undefined, catalog)).toMatchObject({ open: 'base', build: { base: 'cart' } });
  });

  it('has nothing to begin with where no robots are listed', () => {
    expect(firstChoice(undefined, null)).toBeNull();
    expect(firstChoice('ur5e', { robots: [] } as unknown as Catalog)).toBeNull();
  });

  it('knows what a library robot can be', () => {
    expect(['cart', 'ur5e', 'g1'].map(roleOf)).toEqual(['base', 'arm', null]);
  });
});
