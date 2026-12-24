/**
 * Does a pose touch? MuJoCo's own collision pipeline on a private MjData, plus a floor test.
 * Pairs already touching at home are designed contacts (stator in rotor, tube in housing) and are ignored.
 */
import type { MjData } from '@mujoco/mujoco';
import type { Contact } from '../../core/collision/hull';
import { type Follower, follow } from '../model/followers';
import type { ModelHandle } from '../model/handle';
import { type DataArrays, state } from '../runtime/arrays';
import { eachContact } from './contacts';
import { lowestZ } from './floor';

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
    const floor = opts.floor;
    this.floorGeoms = floor ? floor.geoms.filter((g) => this.low(g) >= floor.z - opts.tol) : [];
  }

  hit(q: number[]): Contact | null {
    this.place(q);
    let found: Contact | null = null;
    eachContact(this.data, (g1, g2, dist) => {
      if (found || dist >= -this.opts.tol || this.designed.has(pairKey(g1, g2))) return;
      found = { a: this.opts.label(g1), b: this.opts.label(g2) };
    });
    if (found || !this.floorTest) return found;
    const z = this.opts.floor?.z ?? 0;
    const g = this.floorGeoms.find((geom) => this.low(geom) < z - this.opts.tol);
    return g === undefined ? null : { a: this.opts.label(g), b: 'floor' };
  }

  dispose(): void {
    if (this.owned) this.handle.dispose();
    else this.data.delete();
  }

  private low(g: number): number {
    return lowestZ(this.handle.model, this.data, g);
  }

  /** Where every body is at `q`, in the robot's own frame. */
  frames(q: number[]): Pick<DataArrays, 'xpos' | 'xquat'> {
    const d = state(this.data);
    d.qpos.set(this.opts.rest);
    this.opts.qposAdr.forEach((adr, k) => (d.qpos[adr] = q[k]));
    follow(d.qpos, this.opts.followers);
    this.handle.mj.mj_kinematics(this.handle.model, this.data);
    return d;
  }

  private place(q: number[]): void {
    this.frames(q);
    this.handle.mj.mj_collision(this.handle.model, this.data);
  }
}
