/**
 * The tool of the arm being steered: the limb that carries it, the joints and the orientation it keeps, and where a
 * joint pose puts it, in the robot's frame and in the world.
 */
import * as THREE from 'three';
import { chainFrames } from '../../../../core/chain/kinematics/frames';
import { limbQ } from '../../../../core/chain/limbs/types';
import { type Mat3, matMul, matVec, rodrigues } from '../../../../core/math/linear/mat3';
import { applyTransform } from '../../../../core/math/linear/transform';
import { type Vec3, cross, dot, norm, normalize, scale, sub } from '../../../../core/math/linear/vec';
import { rotationError } from '../../../../core/motion/stepping/limb-pose';
import { bodyFor } from '../../../robots/body';
import type { RobotSession } from '../../../robots/session';

const DOWN: Vec3 = [0, 0, -1];
/** A turn on the spot leads by this many joint steps, and is damped more than a move: it meets the poses an arm shakes in. */
const LEAD = 2;
const TURN_DAMP = 0.04;

/** Cosine of how far off plumb a tool still points down, and how far off square (rad) jaws are square to a part. */
const PLUMB = Math.cos(0.02);
const SQUARE = 0.03;

/** An angle as one between a quarter turn back and one on, for what looks the same after half a turn. */
const halfTurn = (a: number): number => a - Math.PI * Math.round(a / Math.PI);

/** The rotation that takes the tool's approach axis straight down, the shortest way round. */
function pointedDown(R: Mat3, approach: Vec3): Mat3 {
  const d = normalize(matVec(R, approach)), axis = cross(d, DOWN), s = norm(axis);
  if (s > 1e-6) return matMul(rodrigues(scale(axis, 1 / s), Math.atan2(s, dot(d, DOWN))), R);
  return dot(d, DOWN) > 0 ? R : matMul(rodrigues([1, 0, 0], Math.PI), R);
}

export class ArmTool {
  /** The robot it is on; null while no arm is steered. */
  s: RobotSession | null = null;
  limb = 0;
  /** The working end, in the frame of the limb's tip. */
  point: Vec3 = [0, 0, 0];
  /** Joints that stay as they are while the tool moves. */
  held = new Set<number>();
  length = 1;
  /** The orientation kept while the tool moves; null short of six joints. */
  hold: Mat3 | null = null;
  /** The one it is being turned to; null once it has it. */
  aim: Mat3 | null = null;
  /** The one it had before that turn, and whether it goes back to it for now, to make room for a move. */
  private was: Mat3 | null = null;
  gives = false;
  /** Whether it points straight down. */
  down = false;

  constructor(private readonly overlay: THREE.Object3D) {}

  get rig() {
    return this.s?.rigs[this.limb] ?? null;
  }

  /** Take up a limb of a robot from where it stands; `base` are the joints of its planar base. */
  seat(s: RobotSession, limb: number, q: number[], base: number[] | null): void {
    this.s = s;
    this.limb = limb;
    const l = s.limbs[this.limb], rig = this.rig, body = bodyFor(s);
    this.point = rig ? scale(rig.tool.approach, rig.tool.beyond) : [0, 0, 0];
    const others = body.parts.filter((p) => p.kind === 'arm' && !p.limbs.includes(this.limb)).flatMap((p) => s.limbs[p.limb].index);
    // The arrows drive the base, so jogging the tool leaves it where it stands.
    this.held = new Set([...others, ...base ?? []]);
    const f = chainFrames(l.chain, limbQ(l, q));
    this.length = Math.max(0.05, [...f.origins, f.tip.p].slice(1).reduce((sum, p, i) => sum + norm(sub(p, f.origins[i])), 0));
    this.hold = l.index.filter((i) => !this.held.has(i)).length >= 6 ? f.tip.R : null;
    this.aim = null;
  }

  /** Where a joint pose puts it, in the robot's frame. */
  at(q: number[]) {
    const l = this.s!.limbs[this.limb], T = chainFrames(l.chain, limbQ(l, q)).tip;
    return { p: applyTransform(T, this.point), R: T.R, T };
  }

  toWorld = (p: Vec3) => this.overlay.localToWorld(new THREE.Vector3(...p));

  toLocal(v: THREE.Vector3): Vec3 {
    const p = this.overlay.worldToLocal(v.clone());
    return [p.x, p.y, p.z];
  }

  /** A world direction in the robot's frame. */
  dirLocal(d: THREE.Vector3): Vec3 {
    return this.toLocal(d.clone().add(this.toWorld([0, 0, 0])));
  }

  /** Take note of whether it is `down` now; true when that has changed. */
  look(q: number[]): boolean {
    const was = this.down;
    this.down = this.isDown(q);
    return was !== this.down;
  }

  private isDown(q: number[]): boolean {
    return dot(normalize(matVec(this.at(q).R, this.rig?.tool.approach ?? this.flangeAxis(q))), DOWN) > PLUMB;
  }

  /** Turn the tool to point straight down, its jaws to close along `along`, a level way in the robot's frame; one that has all that already, a quarter turn on. */
  pointDown(q: number[], along: Vec3 | null = null): void {
    if (!this.hold) return;
    if (!this.aim) this.was = this.hold;
    const down = this.isDown(q), to = down && this.aim ? this.aim : pointedDown(this.at(q).R, this.rig?.tool.approach ?? this.flangeAxis(q));
    const side = matVec(to, this.rig?.tool.side ?? [1, 0, 0]), off = along ? halfTurn(Math.atan2(along[1], along[0]) - Math.atan2(side[1], side[0])) : 0;
    const by = Math.abs(off) > SQUARE ? off : down ? Math.PI / 2 : 0;
    this.aim = by ? matMul(rodrigues([0, 0, 1], this.wayRound(q, by)), to) : to;
  }

  /** `by`, or half a turn less where the last joint has no room for that: jaws are the same both ways round. */
  private wayRound(q: number[], by: number): number {
    const { limbs, joints } = this.s!, l = limbs[this.limb], last = l.index.at(-1)!, up = chainFrames(l.chain, limbQ(l, q)).axes.at(-1)![2], [lo, hi] = joints[last].limits;
    const fits = (turn: number) => q[last] + turn * Math.sign(up) > lo && q[last] + turn * Math.sign(up) < hi, other = by - Math.sign(by) * Math.PI;
    return fits(by) || !fits(other) ? by : other;
  }

  /** The servo's damping; undefined leaves it to that. */
  get damp(): number | undefined {
    return this.aim ? TURN_DAMP : undefined;
  }

  /**
   * Whether it has yet to turn from `R`, by joint steps of `step`; it gives way only to a tool that is `moving`. The
   * orientation kept leads by a little at a time: asked for all at once, a turn swings the tool off its place.
   */
  turning(R: Mat3, step: number, moving: boolean): boolean {
    this.gives &&= moving && !!this.aim;
    const want = this.gives ? this.was : (this.aim ?? this.hold);
    if (!want) return false;
    const e = rotationError(want, R), left = norm(e), lead = LEAD * step;
    this.hold = this.aim && left > lead ? matMul(rodrigues(scale(e, 1 / left), lead), R) : want;
    if (left > 0.004) return true;
    if (!this.gives) this.aim = null;
    return false;
  }

  /** `to`, a move that turns the tool too, with only so much of the turn that half the way of the move alone, `first`, is left. */
  sharing(from: Vec3, goal: Vec3, first: number[], to: number[]): number[] {
    const way = (q: number[]) => norm(sub(from, goal)) - norm(sub(this.at(q).p, goal));
    const alone = way(first), both = way(to), least = alone > 0 ? alone / 2 : alone;
    if (both >= least) return to;
    const share = (alone - least) / (alone - both);
    return first.map((v, i) => v + share * (to[i] - v));
  }

  /** `to`, or as much of the way there from `safe` as keeps the tool from sinking under `low`: a turn at a joint's limit costs it height. */
  above(low: number, safe: number[], to: number[]): number[] {
    const [a, b] = [safe, to].map((q) => this.at(q).p[2]);
    const share = b < low && b < a ? Math.max(a - low, 0) / (a - b) : 1;
    return share < 1 ? safe.map((v, i) => v + share * (to[i] - v)) : to;
  }

  /** A bare flange faces along the last joint's axis, away from the wrist; CAD tip frames agree on nothing else. */
  private flangeAxis(q: number[]): Vec3 {
    const l = this.s!.limbs[this.limb], f = chainFrames(l.chain, limbQ(l, q)), k = f.axes.length - 1, R = f.tip.R;
    const a = dot(f.axes[k], sub(f.tip.p, f.origins[Math.max(k - 1, 0)])) < 0 ? scale(f.axes[k], -1) : f.axes[k];
    return [R[0] * a[0] + R[3] * a[1] + R[6] * a[2], R[1] * a[0] + R[4] * a[1] + R[7] * a[2], R[2] * a[0] + R[5] * a[1] + R[8] * a[2]];
  }
}
