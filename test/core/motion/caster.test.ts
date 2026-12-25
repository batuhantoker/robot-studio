import { describe, expect, it } from 'vitest';
import type { ChainJoint } from '@/core/chain/model/types';
import { identityTransform } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { type Caster, swing, trailOf } from '@/core/motion/caster';
import type { Command } from '@/core/motion/locomotion';

const AHEAD: Vec3 = [1, 0, 0], FRAME = 1 / 60;
const at = (x: number, y: number): Caster => ({ hinge: 0, hingeSign: 1, spin: 1, spinSign: 1, at: [x, y, 0.16], trail: 0.04, radius: 0.06 });
const CORNERS = [at(0.3, 0.19), at(0.3, -0.19), at(-0.3, 0.19), at(-0.3, -0.19)];

function drive(c: Caster, cmd: Command, seconds: number, angle = 0) {
  let rolled = 0, last = 0;
  for (let t = 0; t < seconds; t += FRAME) {
    const step = swing(c, angle, cmd, AHEAD, FRAME);
    [angle, last] = [step.angle, step.rolled / FRAME];
    rolled += step.rolled;
  }
  return { angle, rolled, speed: last };
}

describe('a caster', () => {
  it.each<[string, Command]>([['ahead', { forward: 0.8, lateral: 0, turn: 0 }], ['round a bend', { forward: 0.6, lateral: 0, turn: 0.9 }], ['on the spot', { forward: 0, lateral: 0, turn: -1.2 }]])('comes to roll without slipping sideways: %s', (_, cmd) => {
    for (const c of CORNERS) {
      const { angle, speed } = drive(c, cmd, 3), [x, y] = c.at, [u, v] = [Math.cos(angle), Math.sin(angle)];
      // The wheel is a trail behind the hinge, so the turn carries it along as well.
      const over = [cmd.forward - cmd.turn * (y - c.trail * v), cmd.turn * (x - c.trail * u)];
      expect(Math.abs(over[1] * u - over[0] * v)).toBeLessThan(2e-3);
      expect(speed).toBeCloseTo(over[0] * u + over[1] * v, 2);
    }
  });

  it('has turned over once the robot has backed up 0.3 m, and rolls forward again', () => {
    const back: Command = { forward: -0.5, lateral: 0, turn: 0 };
    expect(drive(CORNERS[0], back, 0.1).speed).toBeCloseTo(-0.5, 2);
    const { angle, speed } = drive(CORNERS[0], back, 0.6);
    expect(Math.cos(angle)).toBeLessThan(-0.99);
    expect(speed).toBeCloseTo(0.5, 2);
  });

  it('stays as it is while the robot stands', () => {
    expect(drive(CORNERS[0], { forward: 0, lateral: 0, turn: 0 }, 1, Math.PI)).toEqual({ angle: Math.PI, rolled: 0, speed: 0 });
  });

  it('has a hinge that turns all the way and a wheel behind it; anything else steers', () => {
    const hinge = (continuous: boolean): ChainJoint => ({ name: 'j', type: 'hinge', fixed: identityTransform(), axis: [0, 0, 1], limits: [-3, 3], q0: 0, continuous });
    expect(trailOf(hinge(true), [0.3, 0.2, 0.2], [0.26, 0.2, 0.06], AHEAD)).toBeCloseTo(0.04);
    expect(trailOf(hinge(true), [0.3, 0.2, 0.2], [0.3, 0.25, 0.06], AHEAD)).toBe(0);
    expect(trailOf(hinge(false), [0.3, 0.2, 0.2], [0.26, 0.2, 0.06], AHEAD)).toBe(0);
  });
});
