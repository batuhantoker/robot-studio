/** How a gun is held at the spots where a unit is welded: an electrode on either side of the sheets, its back past their free edge. */
import { matVec } from '../../../../math/linear/mat3';
import { applyTransform, compose, invert } from '../../../../math/linear/transform';
import { type Vec3, add, cross, dot, norm, normalize, scale, sub } from '../../../../math/linear/vec';
import { fixed } from '../../arm/fixed';
import type { Arm, Poses } from '../../arm/types';
import type { Berth } from '../berth';
import type { Held, Holding, Out } from './holding';

/** The gun may be turned about its electrodes by so much, the best first (rad). */
const TURNS = [0, 0.35, -0.35, 0.7, -0.7];
/** Between spots the sheets pass through the open gun, a little way off the electrode that doesn't move, and no further than this to the next (m). */
const OFF = 0.015, NEXT = 0.36, PARTS = 4;
/** It leaves along the sheets past their edge, then straight out, at least until what was behind them has come out, and further still away from the unit (m). */
const PAST = 0.15, OUT = 0.3, LEAST = 0.21, FURTHER = 0.4, STEP = 0.03;

interface Place {
  p: Vec3;
  /** Out of the sheet, and along it to its free edge. */
  n: Vec3;
  free: Vec3;
  /** Which way the back of the gun is. */
  side: Vec3;
}

const squared = (v: Vec3, n: Vec3): Vec3 => normalize(sub(v, scale(n, dot(v, n))));
const between = (a: Vec3, b: Vec3, u: number): Vec3 => add(scale(a, 1 - u), scale(b, u));

export class Spots implements Holding {
  readonly turns = TURNS.length;
  readonly once = 16;

  /** `isGood` says whether the arm can stand like that with a unit at that stop. */
  constructor(private readonly arm: Arm, private readonly berth: Berth, private readonly isGood: (q: readonly number[], stop: number) => boolean) {}

  at(i: number, stop: number): Vec3 {
    return this.place(i, stop, 0).p;
  }

  holds(i: number, stop: number, turn: number, from: readonly number[]): Poses | null {
    const q = this.pose(this.place(i, stop, turn), 0, from);
    return q && this.isGood(q, stop) ? [q] : null;
  }

  links(a: Held, b: Held, stop: number): Poses | null {
    const [from, to] = [a, b].map((h) => this.place(h.i, stop, h.turn)), [[p], [q]] = [a.poses, b.poses], poses: (readonly number[])[] = [p];
    if (norm(sub(from.p, to.p)) > NEXT) return null;
    for (let k = 1; k < PARTS; k++) {
      const u = k / PARTS, n = normalize(between(from.n, to.n, u)), next = this.pose({ p: between(from.p, to.p, u), n, side: squared(between(from.side, to.side, u), n) }, -OFF * Math.sin(Math.PI * u), p.map((v, j) => v + u * (q[j] - v)));
      if (!next || !this.isGood(next, stop)) return null;
      poses.push(next);
    }
    return [...poses, q];
  }

  leaves({ i, turn, poses: [q] }: Held, stop: number): Out | null {
    const place = this.place(i, stop, turn), { p, n, free } = place, away = normalize(add(n, this.away(i, stop))), steps = (far: number) => Array.from({ length: Math.round(far / STEP) }, (_, k) => (k + 1) * STEP);
    /** As far along there as it gets. */
    const goes = (line: readonly Vec3[], from: readonly number[]): number[][] => { const all = [[...from]]; for (const to of line) { const next = this.pose({ ...place, p: to }, 0, all.at(-1)!); if (!next) break; all.push(next); } return all; };
    const past = steps(PAST).map((d) => add(p, add(scale(free, d), scale(n, -Math.min(OFF, d / 2))))), edge = add(p, scale(free, PAST)), out = goes([...past, ...steps(OUT).map((d) => add(edge, scale(n, d)))], q), far = (out.length - 1 - past.length) * STEP;
    if (far < LEAST) return null;
    const further = goes(steps(FURTHER).map((d) => add(add(edge, scale(n, far)), scale(away, d))), out.at(-1)!).slice(1);
    return { out, further: further.length ? further : undefined };
  }

  private pose({ p, n, side }: Omit<Place, 'free'>, off: number, from: readonly number[]): number[] | null {
    return fixed(this.arm, add(p, scale(n, off)), scale(n, -1), side, from);
  }

  /** In the arm's own frame. */
  private place(i: number, stop: number, turn: number): Place {
    const to = compose(invert(this.arm.base), this.berth.units[stop]), { p, n, free } = this.berth.product.spots()[i], [out, edge] = [n, free].map((v) => matVec(to.R, v)), along = squared(edge, out);
    return { p: applyTransform(to, p), n: out, free: along, side: add(scale(along, Math.cos(TURNS[turn])), scale(cross(out, along), Math.sin(TURNS[turn]))) };
  }

  /** To the side of the unit that the spot is on. */
  private away(i: number, stop: number): Vec3 {
    return matVec(compose(invert(this.arm.base), this.berth.units[stop]).R, [0, Math.sign(this.berth.product.spots()[i].p[1]), 0]);
  }
}
