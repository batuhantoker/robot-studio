/**
 * Does a pose touch? MuJoCo's own collision pipeline on a private MjData, plus a floor test.
 * Pairs already touching at home are designed contacts (stator in rotor, tube in housing) and are ignored.
 */
import type { MjData } from '@mujoco/mujoco';
import type { Contact } from '../../core/collision/hull';
import { type Follower, follow } from '../model/followers';
import type { ModelHandle } from '../model/handle';
import { type DataArrays, arrays, state } from '../runtime/arrays';
import { eachContact } from './contacts';
import { lowestOf } from './floor';

export interface CheckerOptions {
  /** qpos address of each robot joint; `rest` fills everything else. */
  qposAdr: number[];
  rest: Float64Array;
  followers?: Follower[];
  home: number[];
  label: (geom: number) => string;
  /** Geoms kept above the floor; null for robots that settle on it. */
  floor: { z: number; geoms: number[] } | null;
  /** Penetration tolerated before a pose counts as touching (m). */
  tol: number;
  /** False when the model has no collision geometry, so only the floor can stop it. */
  self: boolean;
}

/** Stands for the floor among the geoms. */
export const FLOOR = -1;

const pairKey = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);

export class CollisionChecker {
  private readonly data: MjData;
  private readonly designed = new Set<number>();
  private readonly floorGeoms: number[];
  /** Off while the robot is shown other than its model stands (a hand bolted palm up to a wall has no floor below it). */
  floorTest = true;

  constructor(readonly handle: ModelHandle, readonly opts: CheckerOptions, private readonly owned: boolean) {
    // An owned model is ours alone; a shared one (imported CAD) gets a private MjData beside the session's.
    this.data = owned ? handle.data : new handle.mj.MjData(handle.model);
    this.place(opts.home);
    eachContact(this.data, (g1, g2) => void this.designed.add(pairKey(g1, g2)));
    const { floor, tol } = opts, low = this.low;
    this.floorGeoms = floor ? floor.geoms.filter((g) => low(g) >= floor.z - tol) : [];
  }

  /** Every contact at `q` between geoms that didn't touch at home, `FLOOR` for the second where it is the floor, until `fn` has seen enough. */
  eachTouch(q: number[], fn: (a: number, b: number) => boolean): void {
    this.place(q);
    let enough = false;
    eachContact(this.data, (g1, g2, dist) => {
      if (enough || dist >= -this.opts.tol || this.designed.has(pairKey(g1, g2))) return;
      enough = fn(g1, g2);
    });
    if (enough || !this.floorTest) return;
    const z = this.opts.floor?.z ?? 0, { low } = this;
    for (const g of this.floorGeoms) if (low(g) < z - this.opts.tol && fn(g, FLOOR)) return;
  }

  hit(q: number[]): Contact | null {
    let found: Contact | null = null;
    this.eachTouch(q, (a, b) => {
      found = { a: this.opts.label(a), b: b === FLOOR ? 'floor' : this.opts.label(b) };
      return true;
    });
    return found;
  }

  /** How high the lowest of these geoms is at `q` (m). */
  lowest(q: number[], geoms: number[]): number {
    this.frames(q);
    return Math.min(...geoms.map(this.low));
  }

  /** What touches at this pose may do so from now on, where `meant` says so of the two bodies. */
  permit(q: number[], meant: (a: number, b: number) => boolean): void {
    const { geom_bodyid } = arrays(this.handle.model);
    this.place(q);
    eachContact(this.data, (g1, g2) => {
      if (meant(geom_bodyid[g1], geom_bodyid[g2])) this.designed.add(pairKey(g1, g2));
    });
  }

  dispose(): void {
    if (this.owned) this.handle.dispose();
    else this.data.delete();
  }

  /** The lowest point of a geom where it is now. */
  private get low(): (geom: number) => number {
    return lowestOf(this.handle.model, this.data);
  }

  /** Where every body is at `q`, in the robot's own frame. */
  frames(q: number[]): Pick<DataArrays, 'xpos' | 'xquat'> {
    const d = state(this.data), { qpos } = d;
    qpos.set(this.opts.rest);
    this.opts.qposAdr.forEach((adr, k) => (qpos[adr] = q[k]));
    follow(qpos, this.opts.followers);
    this.handle.mj.mj_kinematics(this.handle.model, this.data);
    return d;
  }

  private place(q: number[]): void {
    this.frames(q);
    this.handle.mj.mj_collision(this.handle.model, this.data);
  }
}
