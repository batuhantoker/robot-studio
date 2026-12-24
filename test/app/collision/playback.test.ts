/** How far the stage may go in a frame before something touches. */
import { describe, expect, it } from 'vitest';
import { type Touches, advance, stageGuard } from '@/app/collision/playback';
import type { Placed, StageCheck } from '@/app/collision/stage';
import type { Stop } from '@/app/state/types';
import { translation } from '@/core/math/linear/transform';
import { hitFloor, met, robot, stand } from '../../support/line-robots';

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

  it('lets two that touch come a little closer, but not into each other', () => {
    const at = (dist: number): Touches => new Map([['a|b', { ...pair, dist }]]), air = (u: number) => 0.0015 - 0.01 * u;
    const r = advance((u) => at(air(u)), at(0.0015), 4);
    expect(r.stop).toMatchObject(pair);
    expect(air(r.u)).toBeGreaterThanOrEqual(0.0005 - 1e-8);
    expect(air(r.u)).toBeLessThan(0.0006);
    expect(advance((u) => at(0.0015 + 0.0005 * Math.sin(6 * u)), at(0.0015), 9)).toMatchObject({ u: 1, stop: null });
  });

  it('holds still when the step begins in a new contact, and then knows it', () => {
    const r = advance(beyond(-1), none, 5);
    expect(r).toMatchObject({ u: 0, stop: pair });
    expect([...r.touches.keys()]).toEqual(['a|b']);
    expect(advance(beyond(-1), r.touches, 5)).toMatchObject({ u: 1, stop: null });
  });
});

const check = {
  meetings: (stage: Placed[]) => stage.flatMap((a, i) => stage.slice(i + 1).filter((b) => Math.abs(a.q[0] + a.at.p[0] - b.q[0] - b.at.p[0]) < 0.1)
    .map((b) => ({ a: a.key, b: b.key, contact: { a: 'hand', b: 'arm' } }))),
} as unknown as StageCheck;

const guard = () => stageGuard(check, (key) => key.toUpperCase());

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

  it('does not go through a robot that settled against another after the stop, however often it is resumed', () => {
    const measured = {
      meetings: ([p, q]: Placed[]) => {
        const dist = Math.hypot(q.q[0] - p.q[0], q.at.p[2]) - 0.1;
        return dist < 0.002 ? [{ a: p.key, b: q.key, contact: { a: 'hand', b: 'arm' }, dist }] : [];
      },
    } as unknown as StageCheck;
    const g = stageGuard(measured, (key) => key);
    let x = 0, z = 0.0147;
    const run = (name: string | null, step = 0.05) => {
      const from = x, r = g((u) => [stand('a', a, from + u * step), stand('b', b, 0.5, { at: translation([0, 0, z]) })], 1 / 60, name);
      x = from + r.u * (name ? step : 0);
      return r;
    };
    while (!run('one').stop) expect(x).toBeLessThan(1);
    z = 0;
    expect(run(null).touching).toBe('a ↔ b');
    for (let i = 0; i < 200; i++) {
      expect(run('one').stop).toEqual(met('a', 'b'));
      run(null);
    }
    expect(x).toBeLessThanOrEqual(0.39951);
    expect(run('two', -0.05)).toMatchObject({ u: 1, stop: null, touching: null });
  });

  it('looks again when only the jaws of a gripper have moved', () => {
    const wide = { meetings: ([p]: Placed[]) => (p.jaws![0] > 0.05 ? [{ a: 'a', b: 'b', contact: { a: 'finger', b: 'arm' }, dist: 0.001 }] : []) } as unknown as StageCheck;
    const g = stageGuard(wide, (key) => key), at = (gap: number) => () => [stand('a', a, 0, { jaws: [gap] }), stand('b', b, 0)];
    expect(g(at(0.1), 0, null).touching).toBe('a ↔ b');
    expect(g(at(0.02), 0, null)).toMatchObject({ touching: null, still: false });
    expect(g(at(0.02), 0, null).still).toBe(true);
  });

  it('follows a robot that settles while the stage plays with nobody on the move', () => {
    const low = { meetings: ([p]: Placed[]) => (p.at.p[2] < 0.5 ? [{ a: 'a', b: 'b', contact: { a: 'hand', b: 'arm' }, dist: 0.001 }] : []) } as unknown as StageCheck;
    const g = stageGuard(low, (key) => key), rests = { running: false };
    const at = (z: number) => () => [stand('a', a, 0, { ...rests, at: translation([0, 0, z]) }), stand('b', b, 0, rests)];
    expect(g(at(1), 1 / 60, 'run').touching).toBeNull();
    expect(g(at(0.4), 1 / 60, 'run')).toMatchObject({ touching: 'a ↔ b', stop: null });
    expect(g(at(1), 1 / 60, 'run')).toMatchObject({ touching: null, stop: null });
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
