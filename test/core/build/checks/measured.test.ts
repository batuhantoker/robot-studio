import { expect, it } from 'vitest';
import { checkBuild } from '@/core/build/checks/check';
import { kept, measuredOn } from '@/core/build/checks/measured';
import type { Measured } from '@/core/build/checks/types';
import type { RobotBuild } from '@/core/build/recipe';
import { loadout } from './parts';

const build: RobotBuild = { base: 'cart', arm: 'arm', tool: 'parallel', at: { x: 0.1, y: 0, yaw: 0 }, load: 3 };
const none = { ahead: null, behind: null, left: null, right: null }, found: Measured = { floor: none, table: { ...none, ahead: 0.4 }, blocked: ['ahead'] };

it('knows what was measured on a robot, whatever it is meant to lift', () => {
  const last = kept(build, found);
  expect(measuredOn(build, last)).toBe(found);
  expect(measuredOn({ ...build, load: 7 }, last)).toBe(found);
  expect(measuredOn({ ...build, at: { x: 0.1001, y: 0, yaw: 2 * Math.PI } }, last)).toBe(found);
});

it('says nothing about a robot with another part, or with its arm somewhere else', () => {
  const last = kept(build, found), others: Partial<RobotBuild>[] = [{ base: 'van' }, { arm: 'other' }, { tool: null }, { at: { x: 0.105, y: 0, yaw: 0 } }, { at: { x: 0.1, y: 0, yaw: 0.1 } }];
  expect(others.map((change) => measuredOn({ ...build, ...change }, last))).toEqual(others.map(() => null));
  expect(measuredOn(build, null)).toBeNull();
});

it('leaves the figures of any other robot to the tables', () => {
  const last = kept(build, found), figures = (b: RobotBuild) => checkBuild(loadout({ at: b.at }), measuredOn(b, last)).figures, moved = { ...build, at: { x: 0, y: 0, yaw: 0 } };
  expect(figures(build)).toMatchObject({ floor: found.floor, table: found.table });
  expect(figures(moved)).toEqual(checkBuild(loadout({ at: moved.at })).figures);
  expect(figures(moved).floor.ahead).toBeCloseTo(0.1, 12);
});
