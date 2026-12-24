/** A rotorcraft flies to the velocity asked for and leans into its acceleration. */
import type { Vec3 } from '../math/linear/vec';
import { type Craft, DEG, type FlightInput, G, type Ground, clamp, ease, wrap } from './craft';

export interface RotorSpec {
  /** Top ground speed, climb rate (m/s) and turn rate (rad/s). */
  speed: number;
  climb: number;
  turn: number;
  /** Height it lifts to on taking off (m above the ground). */
  hover: number;
  /** Centre height over the ground when sitting on it. */
  gear: number;
}

/** Sizes the envelope from the craft's span: a 10 cm micro quad darts about, a 1.2 m rotor cruises. */
export function rotorSpec(span: number, gear: number): RotorSpec {
  const speed = clamp(3.5 + 7 * span, 3, 12);
  return { speed, climb: clamp(0.45 * speed, 1.2, 4), turn: 1.4, hover: clamp(3.5 * span + 0.8, 1, 5), gear };
}

export class Rotorcraft {
  readonly c: Craft;
  private yawRate = 0;
  private acc: Vec3 = [0, 0, 0];
  /** Climbing to hover height on its own after a take-off. */
  private lifting = false;
  /** Coming straight down to land. */
  private landing = false;

  constructor(readonly spec: RotorSpec, at: Vec3, yaw: number) {
    this.c = { p: [...at], v: [0, 0, 0], yaw, pitch: 0, roll: 0, airborne: false, power: 0 };
  }

  takeOff(): void {
    if (this.c.airborne && !this.landing) return;
    this.landing = false;
    this.lifting = true;
    this.c.airborne = true;
  }

  land(): void {
    if (this.c.airborne) this.landing = true;
    this.lifting = false;
  }

  get state(): 'grounded' | 'lifting' | 'landing' | 'flying' {
    return !this.c.airborne ? 'grounded' : this.lifting ? 'lifting' : this.landing ? 'landing' : 'flying';
  }

  step(input: FlightInput, dt: number, ground: Ground): void {
    const { c, spec } = this;
    const moving = input.ahead || input.turn || input.climb > 0 || input.slide;
    if (!c.airborne && moving) this.takeOff();
    if (input.climb < 0 && this.lifting) this.lifting = false;
    if (input.climb || input.ahead || input.slide) this.landing = false;
    const fast = input.fast ? 1.6 : 1;
    const top = spec.speed * fast;
    const [cs, sn] = [Math.cos(c.yaw), Math.sin(c.yaw)];
    const below = ground(c.p[0], c.p[1]) + spec.gear;
    let vz = input.climb * spec.climb * fast;
    if (this.lifting) {
      vz = Math.max(vz, spec.climb * 0.8 * clamp((below + spec.hover - c.p[2]) / (0.4 * spec.hover), 0, 1));
      if (c.p[2] >= below + spec.hover * 0.97) this.lifting = false;
    }
    if (this.landing) vz = -spec.climb * 0.6 * clamp((c.p[2] - below) / (0.5 * spec.hover) + 0.25, 0.25, 1);
    const want: Vec3 = c.airborne
      ? [(cs * input.ahead - sn * -input.slide) * top, (sn * input.ahead + cs * -input.slide) * top, vz]
      : [0, 0, 0];
    const v0: Vec3 = [...c.v];
    const kh = ease(dt, 0.55), kz = ease(dt, 0.3);
    c.v = [c.v[0] + (want[0] - c.v[0]) * kh, c.v[1] + (want[1] - c.v[1]) * kh, c.v[2] + (want[2] - c.v[2]) * kz];
    const a: Vec3 = [(c.v[0] - v0[0]) / Math.max(dt, 1e-4), (c.v[1] - v0[1]) / Math.max(dt, 1e-4), (c.v[2] - v0[2]) / Math.max(dt, 1e-4)];
    const ka = ease(dt, 0.12);
    this.acc = [this.acc[0] + (a[0] - this.acc[0]) * ka, this.acc[1] + (a[1] - this.acc[1]) * ka, this.acc[2] + (a[2] - this.acc[2]) * ka];
    this.yawRate += ((c.airborne ? -input.turn * spec.turn * (input.fast ? 1.3 : 1) : 0) - this.yawRate) * ease(dt, 0.22);
    c.yaw = wrap(c.yaw + this.yawRate * dt);
    c.p = [c.p[0] + c.v[0] * dt, c.p[1] + c.v[1] * dt, c.p[2] + c.v[2] * dt];
    const floor = ground(c.p[0], c.p[1]) + spec.gear;
    if (c.p[2] <= floor) {
      c.p[2] = floor;
      if (c.v[2] < 0) c.v[2] = 0;
      if (c.airborne && !this.lifting && (this.landing || input.climb < 0 || vz <= 0) && !input.ahead && !input.slide) {
        c.airborne = false;
        this.landing = false;
        c.v = [0, 0, 0];
      }
    }
    // A multirotor tilts its thrust to accelerate, and leans against its own drag at speed.
    const drag = (G * Math.tan(14 * DEG)) / spec.speed;
    const ax = this.acc[0] + drag * c.v[0], ay = this.acc[1] + drag * c.v[1];
    const ahead = cs * ax + sn * ay, leftward = -sn * ax + cs * ay;
    const lean = c.airborne ? 1 : 0;
    const pitch = -Math.atan((0.75 * ahead) / G) * lean, roll = -Math.atan((0.75 * leftward) / G) * lean;
    const kt = ease(dt, 0.08);
    c.pitch += (clamp(pitch, -28 * DEG, 28 * DEG) - c.pitch) * kt;
    c.roll += (clamp(roll, -28 * DEG, 28 * DEG) - c.roll) * kt;
    const effort = c.airborne ? 0.62 + 0.25 * clamp(Math.hypot(ax, ay) / G + Math.max(this.acc[2], 0) / G + Math.max(c.v[2], 0) / (2 * spec.climb), 0, 1.5) : 0;
    c.power += (effort - c.power) * ease(dt, c.airborne ? 0.25 : 0.7);
  }
}
