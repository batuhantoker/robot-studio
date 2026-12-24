import { describe, expect, it, vi } from 'vitest';
import { type Touches, advance, stageGuard } from '@/app/collision/playback';
import { type Placed, StageCheck } from '@/app/collision/stage';
import { jog, randomFree } from '@/app/collision/jog';
import type { RobotSession } from '@/app/robots/session';
import { stopText } from '@/app/scene/names';
import type { Stop } from '@/app/state/types';
import { identityTransform, translation } from '@/core/math/linear/transform';

const none: Touches = new Map();
const pair: Stop = { robots: ['a', 'b'], contact: { a: 'hand', b: 'arm' } };
const beyond = (at: number) => (u: number): Touches => (u > at ? new Map([['a|b', pair]]) : none);

describe('how far a step goes', () => {
  it('goes all the way when nothing touches', () => {
    expect(advance(() => none, none, 4)).toEqual({ u: 1, stop: null, touches: none });
  });

  it('stops just short of a contact, and never past it', () => {
    const r = advance(beyond(0.37), none, 3);
    expect(r.stop).toBe(pair);
    expect(r.u).toBeLessThanOrEqual(0.37);
    expect(r.u).toBeGreaterThan(0.36);
    expect(r.touches.size).toBe(0);
  });

  it('sees a contact that comes and goes within one step', () => {
    const graze = (u: number): Touches => (u > 0.45 && u < 0.55 ? new Map([['a|b', pair]]) : none);
    expect(advance(graze, none, 1).stop).toBeNull();
    expect(advance(graze, none, 12).stop).toBe(pair);
  });

  it('lets what already touches come apart, and catches it when it meets again', () => {
    const known = beyond(-1)(0);
    const parting = (u: number) => (u < 0.4 ? known : none);
    expect(advance(parting, known, 10)).toMatchObject({ u: 1, stop: null });
    const again = (u: number) => (u < 0.3 || u > 0.7 ? known : none);
    const r = advance(again, known, 10);
    expect(r.stop).toBe(pair);
    expect(r.u).toBeGreaterThan(0.6);
    expect(r.u).toBeLessThanOrEqual(0.7);
  });

  it('holds still when the step begins in a new contact, and then knows it', () => {
    const r = advance(beyond(-1), none, 5);
    expect(r).toMatchObject({ u: 0, stop: pair });
    expect([...r.touches.keys()]).toEqual(['a|b']);
    expect(advance(beyond(-1), r.touches, 5)).toMatchObject({ u: 1, stop: null });
  });
});

/** Points on a line that touch within 0.1 of each other, and touch themselves past `wall`. */
const robot = (wall = Infinity) => ({
  joints: [{ name: 'j', type: 'slide', limits: [-10, 10] }],
  collision: { hit: (q: number[]) => (q[0] > wall ? { a: 'link', b: 'floor' } : null) },
}) as unknown as RobotSession;

const check = {
  meetings: (stage: Placed[]) => stage.flatMap((a, i) => stage.slice(i + 1).filter((b) => Math.abs(a.q[0] + a.at.p[0] - b.q[0] - b.at.p[0]) < 0.1)
    .map((b) => ({ a: a.key, b: b.key, contact: { a: 'hand', b: 'arm' } }))),
} as unknown as StageCheck;

const stand = (key: string, session: RobotSession, x: number, extra: Partial<Placed> = {}): Placed =>
  ({ key, session, q: [x], body: null, running: true, at: identityTransform(), ...extra });

const guard = () => stageGuard(check, (key) => key.toUpperCase());
/** Two robots that met, and one that ran into the floor. */
const met = (a: string, b: string): Stop => ({ robots: [a, b], contact: { a: 'hand', b: 'arm' } });
const hitFloor = (key: string): Stop => ({ robots: [key], contact: { a: 'link', b: 'floor' } });

describe('the stage guard', () => {
  const a = robot(), b = robot();

  it('stops everyone before two robots meet, and says which two', () => {
    const g = guard();
    const stage = (u: number) => [stand('a', a, u * 0.5), stand('b', b, 1 - u * 0.6)];
    const r = g(stage, 1 / 60, 'run');
    expect(r.stop).toEqual(met('a', 'b'));
    const [p, q] = stage(r.u);
    expect(q.q[0] - p.q[0]).toBeGreaterThanOrEqual(0.1);
    expect(q.q[0] - p.q[0]).toBeLessThan(0.11);
  });

  it('does not step through when playback is resumed', () => {
    const g = guard();
    let x = 0;
    const run = (name: string | null) => {
      const from = x, r = g((u) => [stand('a', a, from + u * 0.05), stand('b', b, 0.5)], 1 / 60, name);
      if (name) x = from + r.u * 0.05;
      return r;
    };
    while (!run('one').stop) expect(x).toBeLessThan(1);
    for (let i = 0; i < 5; i++) {
      expect(run(null).stop).toBeNull();
      expect(run('one').stop).toEqual(met('a', 'b'));
    }
    expect(x).toBeLessThanOrEqual(0.4);
  });

  it('says who touches as they stand, and lets them part', () => {
    const g = guard();
    const at = (x: number) => () => [stand('a', a, x), stand('b', b, 0)];
    expect(g(at(1), 0, null)).toMatchObject({ touching: null, still: false });
    expect(g(at(1), 0, null).still).toBe(true);
    expect(g(at(0.05), 0, null)).toMatchObject({ touching: 'A ↔ B', still: false });
    const away = g((u) => [stand('a', a, 0.05 + u * 0.3), stand('b', b, 0)], 1 / 60, 'run');
    expect(away).toMatchObject({ u: 1, stop: null, touching: null });
  });

  it('looks again when a robot only settles on its feet, a frame after its pose', () => {
    const g = stageGuard({ meetings: (s: Placed[]) => (s[0].at.p[2] < 0.5 ? [{ a: 'a', b: 'b', contact: { a: 'hand', b: 'arm' } }] : []) } as unknown as StageCheck, (key) => key);
    const at = (z: number) => () => [stand('a', a, 0, { at: translation([0, 0, z]) }), stand('b', b, 0)];
    expect(g(at(1), 0, null).touching).toBeNull();
    expect(g(at(0.4), 0, null)).toMatchObject({ touching: 'a ↔ b', still: true });
    expect(g(at(1), 0, null)).toMatchObject({ touching: null, still: true });
  });

  it('counts a robot moved into another while it plays', () => {
    const g = guard();
    const stage = (x: number) => () => [stand('a', a, 0), stand('b', b, 0, { at: translation([x, 0, 0]) })];
    expect(g(stage(1), 1 / 60, 'run').stop).toBeNull();
    expect(g(stage(0.05), 1 / 60, 'run')).toMatchObject({ stop: met('a', 'b'), touching: 'A ↔ B' });
  });

  it('stops for what a robot out of control does to itself', () => {
    const g = guard(), low = robot(0.3);
    const stage = (u: number) => [stand('a', a, -5), stand('b', low, u * 0.6)];
    const r = g(stage, 1 / 60, 'run');
    expect(r.stop).toEqual(hitFloor('b'));
    expect(stage(r.u)[1].q[0]).toBeLessThanOrEqual(0.3);
  });

  it('lets a path that starts in contact with itself leave it', () => {
    const g = guard(), low = robot(0.3);
    expect(g((u) => [stand('a', low, 0.5 - u * 0.1)], 1 / 60, 'run').stop).toBeNull();
    expect(g((u) => [stand('a', low, 0.4 - u * 0.2)], 1 / 60, 'run').stop).toBeNull();
    expect(g((u) => [stand('a', low, 0.2 + u * 0.2)], 1 / 60, 'run').stop).toEqual(hitFloor('a'));
  });

  it('lets a simulated robot pass and says so, but still stops the others', () => {
    const g = guard(), c = robot();
    const sim = (x: number) => (u: number) => [stand('a', a, 0, { simulated: true, running: false }), stand('b', b, 0.05), stand('c', c, x - u * 0.1)];
    expect(g(sim(3), 1 / 60, 'run')).toMatchObject({ u: 1, stop: null, touching: 'A ↔ B' });
    expect(g(sim(0.2), 1 / 60, 'run').stop).toEqual(met('b', 'c'));
    expect(g(sim(3), 0, null).touching).toBe('A ↔ B');
  });
});

describe('a stop in words', () => {
  const names = new Map([['a', 'UR5e'], ['b', 'UR5e (2)']]);

  it('names both robots, or the one that ran into something by itself', () => {
    expect(stopText(met('a', 'b'), names)).toBe('UR5e · hand ↔ UR5e (2) · arm');
    expect(stopText(hitFloor('b'), names, 'a')).toBe('UR5e (2) · link ↔ floor');
    expect(stopText(hitFloor('gone'), names)).toBe('gone · link ↔ floor');
  });

  it('leaves out the name of the robot whose panel it is in', () => {
    expect(stopText(hitFloor('a'), names, 'a')).toBe('link ↔ floor');
    expect(stopText(met('a', 'b'), names, 'a')).toBe('UR5e · hand ↔ UR5e (2) · arm');
  });
});

describe('a check that fails', () => {
  it('says so, leaves the stage running, and starts again with other robots', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {}), said: boolean[] = [];
    const stage = new StageCheck(() => identityTransform(), (failed) => said.push(failed));
    // Robots without a model behind them, which can't be put into one.
    const broken = [stand('a', robot(), 0), stand('b', robot(), 0)];
    expect(stage.meetings(broken)).toEqual([]);
    expect(stage.meetings(broken)).toEqual([]);
    expect(said.at(-1)).toBe(true);
    expect(error).toHaveBeenCalledTimes(1);
    stage.meetings(broken.slice(1));
    expect(said.at(-1)).toBe(false);
    error.mockRestore();
  });
});

describe('jogging near another robot', () => {
  const near = (wall: number, other: number): RobotSession =>
    ({ ...robot(wall), neighbours: (q: number[]) => (q[0] > other ? [{ a: 'hand', b: 'UR5e · arm', robot: 'r2' }] : []) });

  it('stops at whichever comes first', () => {
    expect(jog(near(0.5, 0.2), [0], [1])).toMatchObject({ contact: 'hand ↔ UR5e · arm' });
    expect(jog(near(0.5, 0.2), [0], [1]).q[0]).toBeCloseTo(0.2, 4);
    expect(jog(near(0.2, 0.5), [0], [1])).toMatchObject({ contact: 'link ↔ floor' });
  });

  it('gets a robot out of one contact without letting it into the other', () => {
    const r = jog(near(0.5, -1), [0], [1]);
    expect(r.contact).toBe('link ↔ floor');
    expect(r.q[0]).toBeCloseTo(0.5, 4);
  });

  it('keeps clear of a third robot while it touches another', () => {
    const touch = (robot: string) => ({ a: 'hand', b: `${robot} · arm`, robot });
    const r = jog({ ...robot(), neighbours: (q: number[]) => [touch('r2'), ...(q[0] > 0.4 ? [touch('r3')] : [])] }, [0], [1]);
    expect(r.contact).toBe('hand ↔ r3 · arm');
    expect(r.q[0]).toBeCloseTo(0.4, 4);
  });

  it('draws random poses clear of the others', () => {
    const draws = [0.9, 0.6, 0.1];
    expect(randomFree(near(5, 0.2), [0], () => [draws.shift()!])).toEqual({ q: [0.1], contact: null });
  });
});
