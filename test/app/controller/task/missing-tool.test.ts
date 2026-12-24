/** Why Pick & place is off for a robot built from parts, in words that lead to its Build tab. */
import { expect, it } from 'vitest';
import { missingTool } from '@/app/controller/task/missing-tool';
import type { RobotSession } from '@/app/robots/session';
import type { LibraryEntry } from '@/app/state/types';

const robot = (arm: string, has: Partial<RobotSession> = {}) =>
  missingTool({ id: 'mine:x', category: 'mobile', rigs: [null, null], fitted: null, grips: false, ...has } as RobotSession, [{ id: 'mine:x', build: { arm } } as LibraryEntry]);

it('sends one with an empty flange to the tools', () => {
  expect(robot('ur5e')).toBe('This robot has no gripper. Choose one under Build → Tool.');
});

it('says what a tool that does not grip is, and where to change it', () => {
  expect(robot('ur5e', { fitted: 'torch' })).toBe('A welding torch cannot hold anything. Choose a gripper under Build → Tool.');
});

it('does not offer to change a tool that comes with the arm', () => {
  expect(robot('armor-tattotronix')).toBe('This arm carries a tattoo machine, which cannot hold anything.');
});
