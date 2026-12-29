/** The ways of one arm on its stage: to a spot and from one to the next, clear of all that stands there. What has been worked out is kept. */
import { applyTransform, invert } from '../../../math/linear/transform';
import type { Vec3 } from '../../../math/linear/vec';
import { out } from '../../frames';
import { boxOf } from '../../run/lay';
import type { Plant } from '../../run/plant';
import { solidsNow } from '../../run/shape';
import { overlap } from '../../solids';
import { isServed } from '../../trucks/served';
import type { Pose } from '../../types';
import { paced } from '../arm/pace';
import { along, backed, joined, round, rounded, swung } from '../arm/path';
import { lengthOf } from '../arm/ready';
import type { Arm, Leg, Poses, Stop } from '../arm/types';
import { endOf, facing, pointed } from '../arm/upright';
import { type Held, type Load, carriedTo, heldAt, yawOf } from '../moves/held';
import { barOf, isFree } from '../moves/panel';
import { Around, OFF } from './around';
import { type Asides, asides } from './aside';
import { waysOut } from './ways';

/** What is asked of a way: that it `fits`, that it `rests` at the last spot with room before it gets there; and it may be one that `swings` there by the joints, wherever the tool points meanwhile, or even goes the `long` way back that it came. */
export interface Asked {
  fits?(leg: Leg): boolean;
  rests?: boolean;
  swings?: boolean;
  long?: boolean;
}

/** So much is worked out at a time, for the picture to go on meanwhile. */
const MOST = 2;
/** Every so many poses are looked at, or all the way with a tool that works on parts and swings by them; and what a good may touch by rounding (m). */
const LOOKS = 2, TOUCH = 0.004;
/** The ways from one spot to another that are tried: so much higher than both (m), with the arm pulled in by such a share. */
const ROUNDS = [[0, 0], [0, 0.35], [0.1, 0], [0.1, 0.35], [0.2, 0.2], [0.3, 0.4], [0.5, 0.4]] as const;
/** An arm that swings further than this is quicker pulled in (rad). */
const FAR = 1.2, NEARBY = ROUNDS.map((_, i) => i), AFAR = [...NEARBY.filter((i) => ROUNDS[i][1]), ...NEARBY.filter((i) => !ROUNDS[i][1])];
/** After them come the ways by the joints: straight there, and folded up in between; and each of them from further out where a tool doesn't point down, or else back the way it came and turned aside there (in eighths). */
const TURNED = [0, 2, -2, 3, -3, 4], SWING = ROUNDS.length, FOLD = SWING + 1, FURTHER = SWING + 2, BOTH = SWING + 3, BACK = SWING + 4, BY_JOINTS = [SWING, FOLD, ...NEARBY], SLANTED = [SWING, FURTHER, FOLD, BOTH], LONG = [...SLANTED, ...TURNED.map((_, i) => BACK + i)];
/** So much is kept at the most; what was shut is tried again after so long, and what was clear is looked at again (s). */
const FULL = 600, AGAIN = 4, SURE = 1;
const WHOLE = 2 * Math.PI;
/** Where it begins, from the pose it is bent over its work in: the nearest that is clear, so much higher (m) and turned round so far (in eighths). */
const LIFTS = [0, 0.2, 0.4, 0.6, 0.8], EIGHTHS = [0, 1, -1, 2, -2, 3, -3, 4];

/** One way that was tried from a stop to another: its poses, if there are any, since when it is shut or clear, and how the arm goes, straight through or with a rest before it gets there. */
interface Way {
  poses: Poses | null;
  shut: number;
  clear: number;
  legs: [through?: Leg, rests?: Leg];
}

const near = (v: number, by: number): number => Math.round(v / by);

/** The same stop with its first and its last joint a whole turn further, where they get there. */
function turns({ chain: { joints } }: Arm, stop: Stop): Stop[] {
  const by = (k: number) => [0, WHOLE, -WHOLE].filter((d) => !d || (joints[k].type === 'hinge' && !joints[k].continuous && stop.out.every((q) => q[k] + d >= joints[k].limits[0] && q[k] + d <= joints[k].limits[1])));
  const last = joints.length - 1;
  return by(0).flatMap((a) => by(last).map((b) => (a || b ? { ...stop, out: stop.out.map((q) => q.map((v, k) => v + (k === 0 ? a : k === last ? b : 0))) } : stop)));
}

export class Planner {
  /** How far it reaches from its base (m), and all that stands there. */
  readonly far: number;
  readonly stands: string;
  private done = 0;
  /** When the thought it is at began, and whether it came to its end. */
  private since = -Infinity;
  private ended = true;
  private readonly around: Around;
  private readonly known = new Map<string, { stops: Stop[]; since: number }>();
  private readonly tried = new WeakMap<Stop, WeakMap<Stop, Way[]>>();
  private free: { stops: Stop[]; since: number } | null = null;
  private all: Asides | null = null;

  constructor(private readonly plant: Plant, readonly arm: Arm) {
    this.far = lengthOf(arm, arm.ready);
    this.around = new Around(plant, arm, this.far);
    this.stands = this.around.stands;
  }

  misses = (id: string): boolean => this.around.misses(id);

  /** Another moment to think. What has been found shut stays so until the thought has come to its end, or a long one never would. */
  begins(): void {
    if (this.ended) this.since = this.plant.time;
    [this.done, this.ended] = [0, true];
  }

  /** Bent over its work where it touches nothing and there is room for it, or as it comes where that is nowhere. */
  begin(load: Load, hasRoom: (stop: Stop) => boolean): Stop {
    let first: Stop | null = null;
    for (const stop of this.bent(load)) {
      if (hasRoom(stop)) return stop;
      first ??= stop;
    }
    return this.asides.find(hasRoom) ?? first ?? { out: [this.arm.ready], lean: 0 };
  }

  /** Where it could go now to make room for somebody. */
  get asides(): readonly Stop[] {
    const { arm, plant: { time } } = this, { stops } = (this.all ??= asides(arm));
    if (!this.free || time - this.free.since > AGAIN) this.free = { stops: stops.filter(({ out: poses }) => this.isClear(poses, { gap: arm.grip.max })), since: time };
    return this.free.stops;
  }

  /** The pose it is bent over its work in where that is clear, turned round and higher and higher. */
  private *bent(load: Load): Generator<Stop> {
    const { arm, arm: { ready, chain: { joints: [first] } } } = this;
    for (const lift of LIFTS) for (const eighth of EIGHTHS) {
      const q0 = ready[0] + (eighth * WHOLE) / 8, from = [q0, ...ready.slice(1)];
      if (eighth && (first.type !== 'hinge' || (!first.continuous && (q0 < first.limits[0] || q0 > first.limits[1])))) continue;
      const [x, y, z] = endOf(arm, from).p, q = lift ? pointed(arm, [x, y, z + lift], null, from) : from;
      if (q && this.isClear([q], load)) yield { out: [q], lean: 0 };
    }
  }

  /** The ways to hold a good like this at a spot on an item, to take it or to set it down; none where it can't get there, undefined while that isn't known yet. */
  stops(item: string, at: Pose, held: Held, carries: boolean): readonly Stop[] | undefined {
    const { good, hold } = held, key = [item, good.what, good.size[2], near(at.x, 1e-3), near(at.y, 1e-3), near(at.z, 1e-3), near(at.yaw, 2e-3), hold.turn, hold.lean].join(), was = this.known.get(key);
    if (was && (was.stops.length || this.since - was.since < AGAIN)) return was.stops;
    if (this.done >= MOST) return this.waits();
    if (this.known.size > FULL) this.known.clear();
    const found = this.isFar(at) ? null : this.reached(item, at, held, carries), stops = found ? turns(this.arm, found) : [];
    this.known.set(key, { stops, since: this.plant.time });
    return stops;
  }

  /** From one to the other by the first way that is as asked. Null where there is none, undefined while that isn't known yet. */
  trip(from: Stop, to: Stop, load: Load, { fits, rests = false, swings = false, long = false }: Asked = {}): Leg | null | undefined {
    const { arm, plant: { time } } = this, all = this.tried.get(from) ?? new WeakMap<Stop, Way[]>(), tried = all.get(to) ?? [];
    this.tried.set(from, all.set(to, tried));
    const slants = !!(from.further || to.further);
    for (const i of long ? LONG : swings ? (slants ? SLANTED : BY_JOINTS) : Math.abs(from.out.at(-1)![0] - to.out.at(-1)![0]) > FAR ? AFAR : NEARBY) {
      const was = tried[i], known = !!was && time - was.clear < SURE;
      if (was && (!was.poses || this.since - was.shut < AGAIN)) continue;
      if (!known && this.done >= MOST) return this.waits();
      if (!was) this.done++;
      const way: Way = (tried[i] ??= { poses: this.between(from, to, i), shut: -Infinity, clear: -Infinity, legs: [] }), { poses } = way;
      const leg = poses && (way.legs[Number(rests)] ??= paced(arm, poses, rests && to.out.length > 1 ? [poses.length - to.out.length] : []));
      if (!leg || (fits && !fits(leg))) continue;
      if (known) return leg;
      this.done++;
      if (this.isClear(poses, load, !!arm.covers)) return (way.clear = time), leg;
      way.shut = time;
    }
    return null;
  }

  /** For another moment. */
  private waits(): undefined {
    this.ended = false;
  }

  private between(from: Stop, to: Stop, i: number): Poses | null {
    const { arm } = this, by = i < BACK ? null : backed(arm, from, to, (TURNED[i - BACK] * WHOLE) / 8);
    if (i >= BACK) return by && rounded(by);
    const folds = i === FOLD || i === BOTH, [out, back] = [from, to].map((s) => (i >= FURTHER ? [...s.out, ...(s.further ?? [])] : s.out)), [a, b] = [out, back].map((s) => s.at(-1)!), { folded } = folds ? (this.all ??= asides(arm)) : {};
    if (folds && !folded) return null;
    const mid = i >= SWING ? swung(a, b, folded) : round(arm, from, to, Math.max(endOf(arm, a).p[2], endOf(arm, b).p[2]) + ROUNDS[i][0], ROUNDS[i][1]);
    return mid && rounded(joined(out, mid, [...back].reverse()));
  }

  /** Out of a spot to where there is room. */
  leave({ out: poses }: Stop): Leg {
    return paced(this.arm, poses);
  }

  /** Whether a spot is so far off that no way of holding helps. */
  private isFar({ x, y, z }: Pose): boolean {
    const [bx, by, bz] = this.arm.base.p;
    return Math.hypot(x - bx, y - by, Math.max(z - bz - this.far, 0)) > OFF * this.far;
  }

  private reached(item: string, at: Pose, held: Held, carries: boolean): Stop | null {
    const { arm, plant } = this, { good, hold } = held, turn = at.yaw + hold.turn - yawOf(arm), t = out(at, { x: hold.at[0], y: hold.at[1], yaw: 0 }), back = invert(arm.base);
    for (const line of waysOut(plant.layout.items.get(item), solidsNow(plant, item), this.around.without([good]), good, at, [t.x, t.y, at.z + hold.at[2]], isServed(plant.layout))) {
      const own = line.map((p): Vec3 => applyTransform(back, p)).reverse(), over = pointed(arm, own[0], null, facing(arm, arm.ready, own[0]), hold.lean);
      const first = over && pointed(arm, own[0], turn, over, hold.lean), poses = first && along(arm, own, turn, first, hold.lean);
      this.done += 2;
      if (poses && this.isClear(poses, carries ? { held, gap: hold.gap } : { gap: hold.open, at: [good] })) return { out: poses.reverse(), lean: hold.lean };
    }
    return null;
  }

  /** Whether nothing is touched on the way, neither by the arm nor by what it holds; `all` the way, or only at every other pose. */
  isClear(poses: Poses, { held, gap, at = [] }: Load, all = false): boolean {
    const { arm } = this, solids = this.around.without([...at, held?.good]);
    return poses.every((q, i) => {
      if (!all && i % LOOKS && i < poses.length - 1) return true;
      if (held?.fixed) return !arm.touches(q, solids, gap, undefined, all ? poses[i + 1] : undefined) && isFree(barOf(carriedTo(arm, q, held.fixed), held.good.size), solids, arm, q);
      const is = held && heldAt(arm, q, held.hold), box = is && boxOf(held.good, { ...is, z: is.z + TOUCH });
      return !arm.touches(q, solids, gap, box ?? undefined, all ? poses[i + 1] : undefined) && !(box && solids.some((s) => overlap(s, box) > TOUCH));
    });
  }
}
