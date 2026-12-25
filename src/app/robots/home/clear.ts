/** An arm starts clear of the base it stands on: what touches at home is taken as meant to, and never stops it later. */
import { eachContact } from '../../../physics/collision/contacts';
import { ownName } from '../../../physics/model/attached';
import type { ModelHandle } from '../../../physics/model/handle';
import { JOINT, OBJ, arrays, state } from '../../../physics/runtime/arrays';
import type { Member } from '../load/from-model';
import { startQpos } from './start';

const TURNS = [45, -45, 90, -90, 135, -135, 180].map((deg) => (deg * Math.PI) / 180);

/** Its first joint turned as little as clears the base, or as leaves the fewest parts touching. Nothing where its home does already. */
export function clearHome(h: ModelHandle, members: [base: Member, arm: Member], owner: number[]): Record<string, number> {
  const m = arrays(h.model), { qpos } = state(h.data), rest = startQpos(h, members, owner);
  const first = Array.from({ length: m.njnt }, (_, j) => j).find((j) => owner[m.jnt_bodyid[j]] === 1);
  if (first === undefined || m.jnt_type[first] !== JOINT.hinge) return {};
  const adr = m.jnt_qposadr[first], [lo, hi] = m.jnt_limited[first] ? [m.jnt_range[2 * first], m.jnt_range[2 * first + 1]] : [-Infinity, Infinity];
  const touching = (turn: number): number => {
    const pairs = new Set<string>(), body = (g: number) => m.geom_bodyid[g];
    qpos.set(rest);
    qpos[adr] += turn;
    h.mj.mj_kinematics(h.model, h.data);
    h.mj.mj_collision(h.model, h.data);
    eachContact(h.data, (a, b) => owner[body(a)] !== owner[body(b)] && void pairs.add(`${body(a)} ${body(b)}`));
    return pairs.size;
  };
  let best = 0, least = touching(0);
  for (const turn of TURNS) {
    if (!least) break;
    const count = rest[adr] + turn < lo || rest[adr] + turn > hi ? Infinity : touching(turn);
    if (count < least) [best, least] = [turn, count];
  }
  return best ? { [ownName(members[1], h.name(OBJ.joint, first))]: rest[adr] + best } : {};
}
