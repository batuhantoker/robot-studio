/** The one clock of the stage: how much of it a frame makes, for whom, and how far robots are looked at ahead. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Placed } from '@/app/collision/stage';
import type { RobotSession } from '@/app/robots/session';
import { ahead, halted, paced, runs, stageTime } from '@/app/site/pace';
import type { StudioState } from '@/app/state/types';
import { met, robot, stand } from '../../support/line-robots';

const at = (patch: object): StudioState => ({ mode: 'stage', playing: false, sitePace: 5, surroundings: { motion: true }, ...patch }) as unknown as StudioState;

describe('a frame of the stage', () => {
  it('is as long for robots as for things and people while it is built, and Pause stops them all', () => {
    expect([runs(at({})), paced(at({}), 0.02), stageTime(at({}), 0.02, 0.07)]).toEqual([true, 0.1, 0.07]);
    const paused = at({ playing: true, surroundings: { motion: false } });
    expect([runs(paused), paced(paused, 0.02), stageTime(paused, 0.02, 0)]).toEqual([false, 0, 0]);
    // Robots that stopped before a contact have paused it, and made part of the frame.
    expect(stageTime(paused, 0.02, 0.07)).toBe(0.07);
  });

  it('leaves robots to their own play and pause in every other mode, beside a stage in real time', () => {
    for (const [playing, motion] of [[true, true], [true, false], [false, true], [false, false]]) {
      const s = at({ mode: 'trajectory', playing, surroundings: { motion } });
      expect([runs(s), paced(s, 0.02), stageTime(s, 0.02, 0.07)]).toEqual([playing, playing ? 0.02 : 0, motion ? 0.02 : 0]);
    }
    expect(stageTime(at({ mode: 'pose' }), 3, 0)).toBe(0.25);
  });

  it('stops for good when robots have to stop: all of it while it is built, else the robots', () => {
    const surroundings = { motion: true, floor: 'grid' };
    expect(halted(at({ surroundings }))).toEqual({ playing: false, surroundings: { motion: false, floor: 'grid' } });
    expect(halted(at({ mode: 'pose', surroundings }))).toEqual({ playing: false });
  });
});

describe('looking ahead', () => {
  // However slow the computer is, there is time to look.
  beforeEach(() => void vi.spyOn(performance, 'now').mockReturnValue(0));
  afterEach(() => void vi.restoreAllMocks());
  const [a, b] = [robot(), robot()].map((r): RobotSession => Object.assign(r, { limbs: [] }));
  /** They touch within 0.1 of each other; every look at them is counted. */
  const check = {
    looks: 0,
    meetings: (s: Placed[]) => {
      const dist = Math.abs(s[0].q[0] - s[1].q[0]) - 0.1;
      check.looks++;
      return dist < 0 ? [{ a: 'a', b: 'b', contact: met('a', 'b').contact, dist }] : [];
    },
  };
  /** One stands at 0, the other comes from `x` at `speed` and goes on past it. */
  const passing = (x: number, speed: number, dt: number) => (u: number): Placed[] => [stand('a', a, 0), stand('b', b, x + u * speed * dt)];

  it('ends the frame where two robots come to touch, however far it would take them past each other', () => {
    for (const [speed, dt] of [[1, 0.17], [2, 1], [8, 2.5]]) {
      const u = ahead(check, passing(-0.15, speed, dt), dt), x = -0.15 + u * speed * dt;
      expect(Math.abs(x)).toBeLessThan(0.1);
      // The look before that one, 4 ms earlier at the most, saw them clear.
      expect(x - 0.0041 * speed).toBeLessThan(-0.1);
    }
  });

  it('lets robots go on that never touch, or that touch already and part, but not into each other', () => {
    expect(ahead(check, passing(1, 1, 0.5), 0.5)).toBe(1);
    expect(ahead(check, passing(0.099, 1, 0.5), 0.5)).toBe(1);
    expect(ahead(check, passing(0.099, -1, 0.5), 0.5)).toBeLessThan(0.05);
  });

  it('counts two that have parted again when they come back in the same frame', () => {
    const back = (u: number): Placed[] => [stand('a', a, 0), stand('b', b, 0.099 + Math.sin(u * 2 * Math.PI))];
    expect(ahead(check, back, 1)).toBeCloseTo(0.5, 2);
  });

  it('costs nothing where a frame is short or a robot is alone', () => {
    check.looks = 0;
    expect(ahead(check, passing(-0.105, 1, 1 / 60), 1 / 60)).toBe(1);
    expect(ahead(check, () => [stand('a', a, 0)], 2.5)).toBe(1);
    expect(check.looks).toBe(0);
  });

  it('takes no more looks at a wheel that spins, and few at a path that jumps back to its start', () => {
    const spinning = Object.assign(robot(), { category: 'aerial', limbs: [{ index: [0] }] }), looksAt = (session: RobotSession, x: (u: number) => number) => {
      check.looks = 0;
      expect(ahead(check, (u) => [stand('a', a, 0), stand('b', session, x(u))], 0.2)).toBe(1);
      return check.looks;
    };
    expect(looksAt(b, (u) => 1 + u / 100)).toBe(11);
    expect(looksAt(spinning, (u) => 1 + u * 50)).toBe(11);
    expect(looksAt(b, (u) => (u < 0.55 ? 9 : 1))).toBe(11 + 4);
  });

  it('gets as far as there was time to look, and never stands still', () => {
    let now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    const slow = { meetings: (s: Placed[]) => ((now += 0.5), check.meetings(s)) }, slower = { meetings: (s: Placed[]) => ((now += 50), check.meetings(s)) };
    const still = (u: number): Placed[] => [stand('a', a, 0), stand('b', b, 5 + u / 1000)];
    const part = ahead(slow, still, 1);
    expect(part).toBeGreaterThan(0.05);
    expect(part).toBeLessThan(0.2);
    expect(ahead(slower, still, 1)).toBeCloseTo(1 / 50, 9);
  });
});
