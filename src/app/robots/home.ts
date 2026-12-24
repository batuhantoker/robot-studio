/** The pose a model starts in: each robot's own home, with the joints that need other values there. */
import { ownName } from '../../physics/model/attached';
import type { ModelHandle } from '../../physics/model/handle';
import { OBJ, arrays } from '../../physics/runtime/arrays';
import type { Member } from './from-model';

/** Full qpos. A robot without a `home` keyframe starts at its zero pose. */
export function startQpos(h: ModelHandle, members: Pick<Member, 'prefix' | 'root' | 'home' | 'plan'>[], owner: number[]): Float64Array {
  const m = arrays(h.model), { nkey, key_qpos: keys } = h.model as unknown as { nkey: number; key_qpos: ArrayLike<number> };
  const rest = Float64Array.from(m.qpos0);
  let written = 0;
  for (let j = 0; j < m.njnt; j++) {
    const who = owner[m.jnt_bodyid[j]], x = members[who], key = h.id(OBJ.key, `${x.prefix}home`);
    const adr = m.jnt_qposadr[j], width = (j + 1 < m.njnt ? m.jnt_qposadr[j + 1] : m.nq) - adr;
    // MuJoCo moves the keyframe of an attached robot along with its joints, but only pads that of the robot it is attached to.
    const from = key * m.nq + (who ? adr : written);
    if (key >= 0 && key < nkey) for (let i = 0; i < width; i++) rest[adr + i] = keys[from + i];
    if (!who) written += width;
    const name = ownName(x, h.name(OBJ.joint, j));
    rest[adr] = x.home?.[name] ?? x.plan?.home?.[name] ?? rest[adr];
  }
  return rest;
}
