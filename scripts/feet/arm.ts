/** A catalog arm as its foot is measured: the chain from its root to the flange, over the joints that really move it. */
import type { CatalogRobot } from '@/app/library/catalog';
import { sessionFromCatalog } from '@/app/robots/load/from-catalog';
import { type RobotSession, syncModel } from '@/app/robots/session';
import { armFit } from '@/cad/assembly/mjcf/mounts';
import { ownTool } from '@/cad/assembly/mjcf/own-tools';
import { chainFrames } from '@/core/chain/kinematics/frames';
import { type Limb, type RobotJoint, limbQ } from '@/core/chain/limbs/types';
import type { ChainFrames, ChainJoint } from '@/core/chain/model/types';
import type { Contact } from '@/core/collision/hull';
import { type Transform, compose, quatToMat } from '@/core/math/linear/transform';
import { type Vec3, scale } from '@/core/math/linear/vec';
import { chainFromModel } from '@/physics/extract/chain/from-model';
import { type Follower, followersOf } from '@/physics/model/followers';
import { OBJ, state } from '@/physics/runtime/arrays';

export interface Arm {
  id: string;
  s: RobotSession;
  joints: RobotJoint[];
  /** Its tip is the flange, or the point between the jaws of its own gripper, +z out of it. A linkage's joint shares the index of the one that drives it. */
  limb: Limb;
  home: number[];
  /** Drawing scale of a tool on it. */
  tool: number;
  /** A pose of `joints` as the whole robot's. */
  whole(q: number[]): number[];
}

export const jointsAt = (a: Arm, q: number[]): ChainFrames => chainFrames(a.limb.chain, limbQ(a.limb, q));
export const flangeAt = (a: Arm, q: number[]): Transform => jointsAt(a, q).tip;
/** What of itself the arm touches. */
export const touchesAt = (a: Arm, q: number[]): Contact | null => a.s.collision?.hit(a.whole(q)) ?? null;

/** Where the whole arm balances. */
export function balanceAt(a: Arm, q: number[]): Vec3 {
  syncModel(a.s, a.whole(q));
  const [x, y, z] = state(a.s.handle.data).subtree_com;
  return [x, y, z];
}

/** Turns with the joint that drives it, one to one or the other way round. */
function shared(j: ChainJoint, f: Follower): ChainJoint {
  const [c0, sign, ...rest] = f.coef;
  if (Math.abs(sign) !== 1 || c0 || rest.some((c) => c) || f.at0 || f.lead0) throw new Error(`${j.name} does not simply follow`);
  return { ...j, axis: scale(j.axis, sign) };
}

export async function loadArm(r: CatalogRobot): Promise<Arm> {
  const s = await sessionFromCatalog(r, undefined, null), h = s.handle;
  // On a deck there is no floor beside it.
  if (s.collision) s.collision.floorTest = false;
  const own = ownTool(r.id), fit = armFit(r.id), mount = own?.mounts[0] ?? fit?.mounts[0];
  const { chain, index } = s.limbs[mount?.limb ?? s.defaultFocus];
  const follows = followersOf(h, []), at = (adr: number) => s.qposAdr.indexOf(adr);
  const driver = (i: number) => follows.find((f) => f.adr === s.qposAdr[i] && index.includes(at(f.lead)));
  const free = index.filter((i) => !driver(i));
  const names = chain.joints.map((j) => j.name);
  const carried = (body: string) => chainFromModel(h, names, { body }).attach[h.id(OBJ.body, body)].T;
  const tip = mount ? compose(carried(mount.body), { R: quatToMat(mount.quat), p: [...mount.pos] as Vec3 }) : chain.tip;
  const joints = chain.joints.map((j, k) => { const f = driver(index[k]); return f ? shared(j, f) : j; });
  const limb = { name: r.id, chain: { ...chain, joints, tip }, index: index.map((i) => { const f = driver(i); return free.indexOf(f ? at(f.lead) : i); }) };
  const whole = (q: number[]) => {
    const all = [...s.home];
    free.forEach((i, k) => (all[i] = q[k]));
    for (const f of follows) if (at(f.adr) >= 0) all[at(f.adr)] = f.at0 + f.coef.reduce((sum, c, i) => sum + c * (all[at(f.lead)] - f.lead0) ** i, 0);
    return all;
  };
  return { id: r.id, s, limb, joints: free.map((i) => s.joints[i]), home: free.map((i) => s.home[i]), tool: own?.size ?? fit?.size ?? 0, whole };
}
