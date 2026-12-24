import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { StageCheck } from '@/app/collision/stage';
import { Crew } from '@/app/controller/crew';
import { type LoopDeps, frameLoop } from '@/app/controller/frame-loop';
import { IkMode } from '@/app/controller/modes/ik';
import { programOf } from '@/app/controller/program';
import { defaultPlan } from '@/app/controller/trajectory-presets';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { freshRobot } from '@/app/scene/parked';
import { Store } from '@/app/state/store';
import type { RobotBase, StudioState } from '@/app/state/types';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Transform, translation } from '@/core/math/linear/transform';
import { parseRobot } from '@/core/robot/schema/parse';

const spec = parseRobot(JSON.parse(readFileSync(resolve('presets/studio/ur5e.json'), 'utf8')));
const FRAME = 1 / 60;
/** Face to face, each arm's reach well inside the other's. */
const FACING: RobotBase = { x: -1.3, y: 0, yaw: Math.PI };

let a: RobotSession, b: RobotSession;
beforeAll(async () => {
  [a, b] = [await sessionFromSpec('a', 'UR5e', spec), await sessionFromSpec('b', 'UR5e', spec)];
}, 60_000);

/** Two UR5e, the first in control, played as the studio plays them but drawn nowhere. */
function stage(second: RobotBase, swing = 0) {
  // Stretched out, sweeping across the line between the two bases.
  const out = [a.home[0] - swing, -0.4, 0, ...a.home.slice(3)], turned = [a.home[0] + swing, ...out.slice(1)];
  const plan = swing ? { waypoints: [out, turned, out], stopOpts: [], pace: 'even' as const, duration: 6 } : defaultPlan(a);
  const store = new Store({
    ...freshRobot(), ...plan, q: out, mode: 'trajectory', playing: true, time: 0, stopped: null, touching: null, sessionVersion: 1, explode: 0, rendering: false, overlays: {}, activeKey: 'a',
    scene: [{ key: 'a', entryId: 'ur5e', base: { x: 0, y: 0, yaw: 0 }, parked: null }, { key: 'b', entryId: 'ur5e', base: second, parked: null }],
  } as unknown as StudioState);
  const placeOf = (key: string) => {
    const { base } = store.state.scene.find((r) => r.key === key)!;
    return { R: rodrigues([0, 0, 1], base.yaw), p: [base.x, base.y, 0] as [number, number, number] };
  };
  const crew = new Crew(() => {}), shown: Record<string, number[]> = {}, pilot = vi.fn((_: RobotSession, __: number) => null);
  const physics = { sim: { q: () => out, time: 0, rates: () => out.map(() => 0) }, advance: () => out, last: null, body: null as Transform | null };
  const parked = { ...freshRobot(), ...plan, mode: 'trajectory' as const, q: out };
  crew.join('b', { session: b, program: programOf(b, parked), q: out, focus: 0 });
  const loop = frameLoop({
    store, crew, check: new StageCheck(placeOf), name: (key: string) => (key === 'a' ? 'UR5e' : 'UR5e (2)'), ik: new IkMode(),
    session: () => a, physics: () => physics, motion: () => null, task: () => null, body: () => {}, pilot, focusJoint: () => 0,
    overlays: { fan: { show: () => {} }, trail: { push: () => {} }, update: () => {} }, bus: { publish: (s: { q: number[] }) => (shown.a = s.q) },
  } as unknown as LoopDeps);
  // A second check of its own, on what is shown after each frame.
  const judge = new StageCheck(placeOf);
  const frame = (dt = FRAME) => {
    loop(dt);
    shown.b = crew.poses()[0].q;
    return judge.meetings(judge.placed([{ key: 'a', session: a, q: shown.a, body: null, running: true }, ...crew.poses()]));
  };
  /** Until something stops playback; an arm that never meets the other fails here. */
  const untilStopped = (dt = FRAME) => {
    for (let t = 0; store.state.playing; t += dt) {
      expect(t).toBeLessThan(12);
      expect(frame(dt)).toEqual([]);
    }
  };
  return { store, crew, shown, frame, untilStopped, pilot, physics };
}

describe('an arm on its way to an IK target', () => {
  it('stops for a robot that has moved into the way, whatever it touches already', () => {
    const ik = new IkMode(), touch = (robot: string) => ({ a: 'hand', b: `${robot} · arm`, robot });
    const [x, y, z] = chainFrames(a.limbs[0].chain, a.home).tip.p;
    const run = () => {
      const seen: number[][] = [];
      for (let r = ik.next(a); r; r = ik.next(a)) seen.push(r.q);
      return seen;
    };
    ik.solve(a, [[x, y + 0.4, z - 0.2]], a.home);
    const free = run();
    expect(free.length).toBeGreaterThan(3);
    ik.solve(a, [[x, y + 0.4, z - 0.2]], a.home);
    a.neighbours = (q) => [touch('r2'), ...(free.indexOf(free.find((f) => f.every((v, k) => v === q[k]))!) > 1 ? [touch('r3')] : [])];
    expect(run().at(-1)).toEqual(free[1]);
    expect(ik.blocked).toBe('hand ↔ r3 · arm');
    a.neighbours = undefined;
  });
});

describe('two arms on one stage', () => {
  beforeEach(() => void vi.spyOn(console, 'error').mockImplementation((...e) => { throw new Error(e.join(' ')); }));

  it('run at once, in step, for several rounds of the default path', () => {
    const { store, crew, shown, frame } = stage({ x: 0, y: 1.2, yaw: 0 });
    const from = structuredClone({ ...shown, b: crew.poses()[0].q });
    for (let i = 0; i < 1000; i++) {
      expect(frame()).toEqual([]);
      expect(store.state).toMatchObject({ playing: true, stopped: null, touching: null });
      shown.a.forEach((v, k) => expect(shown.b[k]).toBeCloseTo(v, 6));
      if (i === 60) expect(Math.max(...shown.b.map((v, k) => Math.abs(v - from.b[k])))).toBeGreaterThan(0.05);
    }
    expect(crew.clock).toBeCloseTo(1000 * FRAME, 6);
  });

  it('pause together, and follow the scrubber', () => {
    const { store, crew, shown, frame } = stage({ x: 0, y: 1.2, yaw: 0 });
    for (let i = 0; i < 90; i++) frame();
    store.set({ playing: false });
    frame();
    const held = structuredClone(shown);
    frame();
    expect(shown).toEqual(held);
    store.set({ time: 3 });
    frame();
    expect(crew.clock).toBeCloseTo(3, 6);
    shown.a.forEach((v, k) => expect(shown.b[k]).toBeCloseTo(v, 6));
  });

  it.each([1 / 120, 1 / 60, 1 / 12, 0.7])('stop before a forced crossing, at %f s a frame, and do not push through', (dt) => {
    const { store, crew, frame, untilStopped } = stage(FACING, 1.2);
    untilStopped(dt);
    expect(store.state).toMatchObject({ playing: false, touching: null });
    const { clock } = crew;
    for (let i = 0; i < 5; i++) {
      const { stopped, time } = store.state;
      expect(stopped).toMatchObject({ robots: ['a', 'b'], contact: { a: expect.any(String), b: expect.any(String) } });
      expect(frame(dt)).toEqual([]);
      expect(store.state).toMatchObject({ playing: false, stopped, time });
      store.set({ playing: true });
      expect(frame(dt)).toEqual([]);
      expect(store.state.playing).toBe(false);
    }
    expect(crew.clock - clock).toBeLessThan(0.01);
  });

  it('take no leap after a pause, nor when one has just come into control', () => {
    const { store, crew, frame, pilot } = stage({ x: 0, y: 1.2, yaw: 0 });
    store.set({ mode: 'pilot' });
    for (const dt of [3, 3, FRAME]) frame(dt);
    expect(pilot.mock.calls.map(([, dt]) => dt)).toEqual([FRAME, 0.25, FRAME]);
    expect(crew.clock).toBeCloseTo(0.25 + 2 * FRAME, 9);
  });

  it('are looked for where the simulation has put them, and pass there', () => {
    const { store, frame, physics } = stage({ x: 0, y: 3, yaw: 0 });
    store.set({ mode: 'physics' });
    frame();
    expect(store.state.touching).toBeNull();
    physics.body = translation([0, 3, 0]);
    frame();
    expect(store.state).toMatchObject({ touching: 'UR5e ↔ UR5e (2)', stopped: null, playing: true });
  });

  it('run on once they are moved apart, and the note goes', () => {
    const { store, frame, untilStopped } = stage(FACING, 1.2);
    untilStopped();
    store.set({ scene: store.state.scene.map((r) => (r.key === 'b' ? { ...r, base: { ...r.base, x: -3 } } : r)) });
    frame();
    expect(store.state.stopped).toBeNull();
    store.set({ playing: true });
    for (let i = 0; i < 500; i++) expect(frame()).toEqual([]);
    expect(store.state).toMatchObject({ playing: true, stopped: null });
  });

  it('say so when they are put into each other, and may still be driven apart', () => {
    const { store, frame } = stage({ x: 0, y: 1.2, yaw: 0 });
    store.set({ playing: false });
    frame();
    expect(store.state.touching).toBeNull();
    store.set({ scene: store.state.scene.map((r) => (r.key === 'b' ? { ...r, base: { x: 0.05, y: 0, yaw: 0 } } : r)) });
    expect(frame()).toHaveLength(1);
    expect(store.state).toMatchObject({ touching: 'UR5e ↔ UR5e (2)', stopped: null });
    store.set({ playing: true });
    frame();
    expect(store.state.playing).toBe(true);
  });
});
