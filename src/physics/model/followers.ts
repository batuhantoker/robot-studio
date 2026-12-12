/** Joints a MuJoCo joint equality drives from another (URDF mimics, a balancer's rod): only the solver enforces it, so a static pose must place them. */
import { arrays } from '../runtime/arrays';
import type { ModelHandle } from './handle';

export interface Follower {
  adr: number;
  lead: number;
  /** qpos0 of follower and lead: MuJoCo's polynomial runs on offsets from them. */
  at0: number;
  lead0: number;
  coef: number[];
}

const EQ_JOINT = 2;

/** Every joint equality with a lead, except on joints in `owned`: a limb's own slider poses those. */
export function followersOf(h: Pick<ModelHandle, 'model'>, owned: number[]): Follower[] {
  const m = arrays(h.model);
  const stride = m.neq ? m.eq_data.length / m.neq : 0;
  const skip = new Set(owned);
  const out: Follower[] = [];
  for (let e = 0; e < m.neq; e++) {
    if (m.eq_type[e] !== EQ_JOINT || m.eq_obj2id[e] < 0) continue;
    const adr = m.jnt_qposadr[m.eq_obj1id[e]], lead = m.jnt_qposadr[m.eq_obj2id[e]];
    if (skip.has(adr)) continue;
    const coef = Array.from({ length: 5 }, (_, i) => m.eq_data[stride * e + i]);
    out.push({ adr, lead, at0: m.qpos0[adr], lead0: m.qpos0[lead], coef });
  }
  return out;
}

export function follow(qpos: Float64Array, followers: readonly Follower[] | undefined): void {
  for (const f of followers ?? []) {
    const x = qpos[f.lead] - f.lead0;
    qpos[f.adr] = f.at0 + f.coef.reduce((sum, c, i) => sum + c * x ** i, 0);
  }
}
