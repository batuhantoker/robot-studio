/** The pose a model starts in: each robot's own home, with the joints that need other values there. */
import { ownName } from '../../physics/model/attached';
import type { ModelHandle } from '../../physics/model/handle';
import { OBJ, arrays } from '../../physics/runtime/arrays';
import type { Member } from './from-model';

/** Full qpos. A robot without a `home` keyframe starts at its zero pose. */
export function startQpos(h: ModelHandle, members: Pick<Member, 'prefix' | 'root' | 'home' | 'plan'>[], owner: number[]): Float64Array {
  const m = arrays(h.model), { nkey, key_qpos: keys } = h.model as unknown as { nkey: number; key_qpos: ArrayLike<number> };
  const rest = Float64Array.from(m.qpos0);
  for (let j = 0; j < m.njnt; j++) {
    const x = members[owner[m.jnt_bodyid[j]]], key = h.id(OBJ.key, `${x.prefix}home`);
    const adr = m.jnt_qposadr[j], end = j + 1 < m.njnt ? m.jnt_qposadr[j + 1] : m.nq;
    if (key >= 0 && key < nkey) for (let i = adr; i < end; i++) rest[i] = keys[key * m.nq + i];
    const name = ownName(x, h.name(OBJ.joint, j));
    rest[adr] = x.plan?.home?.[name] ?? x.home?.[name] ?? rest[adr];
  }
  return rest;
}
