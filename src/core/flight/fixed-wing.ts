/** A fixed wing holds airspeed from throttle and drag, banks to turn (a coordinated turn's g·tan(bank)/v) and climbs on its flight path. */
import type { Vec3 } from '../math/linear/vec';
import { type Craft, DEG, type FlightInput, G, type Ground, clamp, ease, wrap } from './craft';

export interface WingSpec {
  cruise: number;
  /** Below this the nose drops to keep flying; there is no stall to fall out of. */
  slow: number;
  /** Speed it rotates and lifts off at on a take-off roll. */
  rotate: number;
  bank: number;
  climb: number;
  gear: number;
}

/** Sized from the span: the 2.6 m Techpod cruises at about 18 m/s. */
export function wingSpec(span: number, gear: number): WingSpec {
  const cruise = clamp(7 * span, 9, 24);
  return { cruise, slow: 0.62 * cruise, rotate: 0.72 * cruise, bank: 38 * DEG, climb: 16 * DEG, gear };
}

export class FixedWing {
  readonly c: Craft;
  /** Throttle setting, 0..1, kept where the keys leave it. */
  throttle = 0.5;
  /** Airspeed and flight path angle. */
  speed: number;
  gamma = 0;
  /** Flight path asked for and the bank the controls hold, for the surfaces. */
  sticks = { roll: 0, pitch: 0, yaw: 0, flap: 0 };
  /** Set while the craft holds the nose up so as not to fly into rising ground. */
  terrain = false;
  slow = false;
  private readonly drag: number;
  private readonly thrust: number;

  constructor(readonly spec: WingSpec, at: Vec3, yaw: number, airborne: boolean) {
    this.speed = airborne ? spec.cruise : 0;
    this.throttle = airborne ? 0.5 : 0;
    this.c = { p: [...at], v: [0, 0, 0], yaw, pitch: 0, roll: 0, airborne, power: this.throttle };
    // Half throttle holds cruise in level flight: v² = throttle · thrust / drag.
    const top = spec.cruise * Math.SQRT2;
    this.thrust = 0.32 * G;
    this.drag = this.thrust / (top * top);
  }

  step(input: FlightInput, dt: number, ground: Ground): void {
    const { c, spec } = this;
    this.throttle = clamp(this.throttle + input.ahead * 0.45 * dt, 0, 1);
    const boost = input.fast ? 1.35 : 1;
    const here = ground(c.p[0], c.p[1]) + spec.gear;
    const onGround = !c.airborne;
    const bankMax = spec.bank * (input.fast ? 1.4 : 1);
    let bankCmd = onGround ? 0 : input.turn * bankMax;
    let gammaCmd = input.climb * spec.climb * (input.fast ? 1.4 : 1);
    // With the throttle cut it stays down and rolls out; with power it lifts off past rotation speed.
    if (onGround) gammaCmd = this.speed > spec.rotate && this.throttle > 0.3 ? Math.max(gammaCmd, 7 * DEG) : 0;
    this.slow = !onGround && this.speed < spec.slow;
    if (this.slow) gammaCmd = Math.min(gammaCmd, -6 * DEG * clamp((spec.slow - this.speed) / (0.2 * spec.slow), 0, 1));
    // Hold enough climb to clear rising ground a few seconds ahead.
    this.terrain = false;
    if (!onGround) {
      const look = Math.max(this.speed, spec.slow) * 3.5;
      const [fx, fy] = [Math.cos(c.yaw), Math.sin(c.yaw)];
      const ahead = Math.max(ground(c.p[0] + fx * look, c.p[1] + fy * look), ground(c.p[0] + fx * look * 0.5, c.p[1] + fy * look * 0.5)) + spec.gear;
      if (ahead > here + 1.5) {
        const need = Math.atan2(ahead + 4 * spec.gear + 3 - c.p[2], look);
        if (need > gammaCmd) {
          gammaCmd = Math.min(need, spec.climb * 1.6);
          this.terrain = true;
          bankCmd *= 0.5;
        }
      }
    }
    const bankStep = 70 * DEG * dt;
    c.roll += clamp((bankCmd - c.roll) * ease(dt, 0.3), -bankStep, bankStep);
    this.gamma += (gammaCmd - this.gamma) * ease(dt, 0.55);
    const accel = this.thrust * this.throttle * boost - this.drag * this.speed * this.speed - G * Math.sin(this.gamma) - (onGround ? (this.throttle < 0.05 ? 2.5 : 0.3) : 0);
    this.speed = Math.max(onGround ? 0 : spec.slow * 0.85, this.speed + accel * dt);
    // Right wing down turns right, toward lower yaw; on the ground the nosewheel steers slowly.
    c.yaw = wrap(c.yaw - (onGround ? input.turn * 0.5 * Math.min(this.speed / 5, 1) : (G * Math.tan(c.roll)) / Math.max(this.speed, 1)) * dt);
    const cg = Math.cos(this.gamma);
    c.v = [this.speed * cg * Math.cos(c.yaw), this.speed * cg * Math.sin(c.yaw), this.speed * Math.sin(this.gamma)];
    c.p = [c.p[0] + c.v[0] * dt, c.p[1] + c.v[1] * dt, c.p[2] + c.v[2] * dt];
    const floor = ground(c.p[0], c.p[1]) + spec.gear;
    if (c.p[2] <= floor) {
      c.p[2] = floor;
      if (this.gamma < 0) this.gamma = 0;
      c.v[2] = Math.max(c.v[2], 0);
      c.airborne = false;
      c.roll += -c.roll * ease(dt, 0.15);
    } else if (c.p[2] > floor + 0.05 * spec.gear + 0.02) c.airborne = true;
    // The nose rides above the flight path by the angle of attack, more when slow.
    const alpha = clamp(3 * DEG * (spec.cruise / Math.max(this.speed, 1)) ** 2, 0, 11 * DEG) - 3 * DEG;
    c.pitch += ((onGround ? Math.min(alpha, 0) + Math.max(this.gamma, 0) : this.gamma + alpha) - c.pitch) * ease(dt, 0.2);
    c.power = this.throttle;
    this.sticks = {
      roll: clamp(((bankCmd - c.roll) / bankMax) * 2.5 + (bankCmd / bankMax) * 0.15, -1, 1),
      pitch: clamp(((gammaCmd - this.gamma) / spec.climb) * 1.8 + input.climb * 0.25, -1, 1),
      yaw: clamp(-(bankCmd / bankMax) * 0.35, -1, 1),
      flap: this.sticks.flap + ((onGround || (this.speed < 0.85 * spec.cruise && c.p[2] - floor < 25)) ? 1 - this.sticks.flap : -this.sticks.flap) * ease(dt, 0.6),
    };
  }
}
