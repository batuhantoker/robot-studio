/**
 * Kinematic flight: smooth, believable motion from the sticks rather than an aerodynamic simulation.
 * A rotorcraft flies to the velocity asked for and leans into its acceleration; a fixed wing holds airspeed
 * from throttle and drag, banks to turn (a coordinated turn's g·tan(bank)/v) and climbs on its flight path.
 * World frame: z up, yaw from +x toward +y. Pitch is nose up, roll is right wing down.
 */
import type { Vec3 } from '../math/linear/vec';

const G = 9.81;
const DEG = Math.PI / 180;

/** Keys and stick, each -1..1: ahead (or throttle), turn right, climb, slide right; `fast` is Shift. */
export interface FlightInput {
  ahead: number;
  turn: number;
  climb: number;
  slide: number;
  fast: boolean;
}

export const NO_INPUT: FlightInput = { ahead: 0, turn: 0, climb: 0, slide: 0, fast: false };

export interface Craft {
  /** Centre of the craft (m) and its heading (rad). */
  p: Vec3;
  v: Vec3;
  yaw: number;
  pitch: number;
  roll: number;
  airborne: boolean;
  /** Share of full power, for the rotors and the readout. */
  power: number;
}

/** Ground height under a point (m), and the gap the landing gear keeps from it. */
export type Ground = (x: number, y: number) => number;

const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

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

/** The craft's attitude as a rotation (row-major) in the world, for a model whose nose points along `nose` (yaw of it). */
export function attitude(c: Pick<Craft, 'yaw' | 'pitch' | 'roll'>, nose = 0): [number, number, number, number, number, number, number, number, number] {
  const [cy, sy] = [Math.cos(c.yaw), Math.sin(c.yaw)];
  const [cp, sp] = [Math.cos(-c.pitch), Math.sin(-c.pitch)];
  const [cr, sr] = [Math.cos(c.roll), Math.sin(c.roll)];
  const [cn, sn] = [Math.cos(-nose), Math.sin(-nose)];
  // Rz(yaw) · Ry(-pitch) · Rx(roll) · Rz(-nose)
  const A = [
    [cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr],
    [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr],
    [-sp, cp * sr, cp * cr],
  ];
  const N = [[cn, -sn, 0], [sn, cn, 0], [0, 0, 1]];
  const out: number[] = [];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) out.push(A[i][0] * N[0][j] + A[i][1] * N[1][j] + A[i][2] * N[2][j]);
  return out as [number, number, number, number, number, number, number, number, number];
}
