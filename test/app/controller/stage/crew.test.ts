/** The robots that aren't in control, on their one clock. */
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Crew } from '@/app/controller/stage/crew';
import type { Program } from '@/app/controller/stage/program';
import { sessionFromSpec } from '@/app/robots/from-spec';
import type { RobotSession } from '@/app/robots/session';
import { parseRobot } from '@/core/robot/schema/parse';

let arm: RobotSession;
beforeAll(async () => {
  arm = await sessionFromSpec('preset:ur5e', 'UR5e', parseRobot(JSON.parse(readFileSync(resolve('presets/studio/ur5e.json'), 'utf8'))));
});

const member = (program: Program | null) => ({ session: arm, program, q: arm.home, focus: 0 });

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
