import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Crew } from '@/app/controller/crew';
import { type Program, programOf } from '@/app/controller/program';
import { MotionPlayer } from '@/app/controller/motion/player';
import { defaultPlan } from '@/app/controller/trajectory-presets';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { freshRobot } from '@/app/scene/parked';
import type { Parked } from '@/app/state/types';
import { parseRobot } from '@/core/robot/schema/parse';

let arm: RobotSession;
beforeAll(async () => {
  arm = await sessionFromSpec('preset:ur5e', 'UR5e', parseRobot(JSON.parse(readFileSync(resolve('presets/studio/ur5e.json'), 'utf8'))));
});

const parked = (patch: Partial<Parked>): Parked => ({ ...freshRobot(), q: arm.home, ...defaultPlan(arm), ...patch });
const member = (program: Program | null) => ({ session: arm, program, q: arm.home, focus: 0 });

describe('what a robot goes on with', () => {
  it('holds its pose in any mode that does not play on the clock', () => {
    for (const mode of ['pose', 'ik', 'task', 'physics', 'pilot', 'workspace'] as const) expect(programOf(arm, parked({ mode }))).toBeNull();
    expect(programOf(arm, parked({ mode: 'motion' }))).toBeNull();
    expect(programOf(arm, parked({ mode: 'trajectory', waypoints: [[0, 0]] }))).toBeNull();
  });

  it('runs its path over and over, through every stop', () => {
    const p = parked({ mode: 'trajectory' }), path = programOf(arm, p)!;
    expect(path).toMatchObject({ label: 'Trajectory', rate: 1 });
    path.at(0).q.forEach((v, k) => expect(v).toBeCloseTo(p.waypoints[0][k], 6));
    expect(path.wrap(p.duration + 1)).toBeCloseTo(1);
    expect(path.wrap(-1)).toBeCloseTo(p.duration - 1);
  });

  it('is still at the last stop when its time is just up', () => {
    const p = parked({ mode: 'trajectory', waypoints: [arm.home, arm.home.map((v) => v + 0.2)], stopOpts: [] }), path = programOf(arm, p)!;
    for (const t of [p.duration, p.duration + 1e-12, p.duration - 1e-12]) path.at(path.wrap(t)).q.forEach((v, k) => expect(v).toBeCloseTo(p.waypoints[1][k], 6));
    expect(path.wrap(p.duration + 0.01)).toBeCloseTo(0.01);
  });

  it('keeps the clip it was playing, and builds one when it has none', () => {
    const player = new MotionPlayer();
    player.load(arm, arm.home);
    const motion = { preset: player.presets[0].id, speed: 0.5, size: 1 };
    const clip = player.ensure(arm, motion.preset, 1, arm.home);
    const on = programOf(arm, parked({ mode: 'motion', motion }), player)!;
    expect(on).toMatchObject({ label: player.presets[0].label, rate: 0.5 });
    expect(on.clip).toBe(clip);
    const back = programOf(arm, parked({ mode: 'motion', motion }))!;
    back.at(1).q.forEach((v, k) => expect(v).toBeCloseTo(on.at(1).q[k], 6));
  });

  it('goes on with what a hand can do by itself, also when the clip is built anew, but not with a prop', () => {
    const extra = (id: string, prop?: true) => ({ id, label: id, hint: '', prop, build: () => ({ period: 1, at: () => arm.home }) });
    const player = new MotionPlayer([() => [extra('cube', true), extra('count')]]);
    player.load(arm, arm.home);
    const plays = (preset: string) => parked({ mode: 'motion', motion: { preset, speed: 1, size: 1 } });
    for (const id of ['cube', 'count']) player.ensure(arm, id, 1, arm.home);
    expect(programOf(arm, plays('cube'), player)).toBeNull();
    expect(programOf(arm, plays('count'), player)).toMatchObject({ label: 'count' });
    expect(programOf(arm, plays('cube'), undefined, player.extras)).toBeNull();
    expect(programOf(arm, plays('count'), undefined, player.extras)).toMatchObject({ label: 'count' });
  });
});

describe('the crew', () => {
  const ramp = (rate = 1): Program => ({ label: 'Ramp', rate, wrap: (t) => Math.max(0, t), at: (t) => ({ q: arm.home.map((v, k) => (k ? v : t / 100)), body: null }), clip: null });
  const first = (crew: Crew, key: string) => crew.poses().find((p) => p.key === key)!.q[0];

  it('moves everyone on one clock, each from where it was and at its own speed', () => {
    const crew = new Crew(() => {});
    crew.clock = 10;
    crew.join('a', member(ramp()), 4);
    crew.join('b', member(ramp(2)), 1);
    expect([first(crew, 'a'), first(crew, 'b')]).toEqual([0.04, 0.01]);
    crew.clock += 3;
    expect(first(crew, 'a')).toBeCloseTo(0.07);
    expect(first(crew, 'b')).toBeCloseTo(0.07);
    expect(crew.leave('b')!.time).toBeCloseTo(7);
    expect(crew.leave('b')).toBeNull();
  });

  it('comes back in step with the clock when the stage is reloaded, and starts over together', () => {
    const crew = new Crew(() => {});
    crew.clock = 5;
    crew.join('a', member(ramp()));
    crew.join('b', member(ramp()), 1);
    expect(first(crew, 'a')).toBeCloseTo(0.05);
    crew.restart();
    expect([crew.clock, first(crew, 'a'), first(crew, 'b')]).toEqual([0, 0, 0]);
  });

  it('redraws only what the clock has moved', () => {
    const drawn: string[] = [];
    const crew = new Crew((key) => drawn.push(key));
    crew.join('runs', member(ramp()));
    crew.join('holds', member(null));
    expect(drawn).toEqual(['runs', 'holds']);
    crew.draw();
    crew.clock = 1;
    crew.draw();
    expect(drawn).toEqual(['runs', 'holds', 'runs']);
  });

  it('tells the list who runs what', () => {
    const crew = new Crew(() => {});
    let changes = 0;
    crew.onChange(() => changes++);
    crew.join('a', member(ramp()));
    crew.join('b', member(null));
    expect([crew.doing('a'), crew.doing('b'), crew.doing('c')]).toEqual(['Ramp', null, null]);
    crew.leave('a');
    expect(changes).toBe(3);
  });
});
