/** Which modules of a robot touch at a pose, by what MuJoCo makes of its hull. */
import { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import { hullMjcf } from '@/core/mjcf/writer/hull';
import type { RobotSpec } from '@/core/robot/schema/types';
import { ModelHandle } from '@/physics/model/handle';
import { OBJ, arrays } from '@/physics/runtime/arrays';

/** Every contact between two modules at a pose, with no tolerance: the checker masks any pair touching at home, however lightly. */
export async function contactProbe(spec: RobotSpec) {
  const asm = buildSpecAssembly(spec);
  const chain = chainFromSpec(spec);
  const hull = asm.hull!;
  const h = await ModelHandle.fromXml(hullMjcf(chain, hull));
  const m = arrays(h.model);
  const adr = chain.joints.map((_, k) => m.jnt_qposadr[k]);
  const rest = Float64Array.from(m.qpos0);
  const data = h.data as unknown as { qpos: Float64Array; ncon: number; contact: { size(): number; get(i: number): { geom1: number; geom2: number; dist: number; delete(): void } | undefined; delete(): void } };
  const at = (q: number[]) => {
    data.qpos.set(rest);
    adr.forEach((a, k) => (data.qpos[a] = q[k]));
    h.mj.mj_kinematics(h.model, h.data);
    h.mj.mj_collision(h.model, h.data);
    const out = new Map<string, number>();
    if (!data.ncon) return out;
    const all = data.contact;
    for (let i = 0; i < all.size(); i++) {
      const c = all.get(i);
      if (!c) continue;
      const [a, b] = [c.geom1, c.geom2].map((g) => hull[Number(h.name(OBJ.geom, g).slice(1))].module);
      if (a !== b) {
        const key = [a, b].sort().join(' / ');
        out.set(key, Math.min(out.get(key) ?? 0, c.dist));
      }
      c.delete();
    }
    all.delete();
    return out;
  };
  return { asm, chain, at, dispose: () => h.dispose() };
}
