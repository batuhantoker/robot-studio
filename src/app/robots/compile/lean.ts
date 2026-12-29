/** Takes the shapes that are only looked at out of a model. They are most of it, and MuJoCo never needs them. */
import type { MjModel, MjSpec, MjsElement } from '@mujoco/mujoco';
import { matVec } from '../../../core/math/linear/mat3';
import { quatToMat } from '../../../core/math/linear/transform';
import { type Vec3, add } from '../../../core/math/linear/vec';
import { type GeomInfo, readGeoms, readMesh, visibleGeom } from '../../../physics/extract/geoms';
import type { Named } from '../../../physics/model/attached';
import type { Shown } from '../../../physics/model/shown';
import { OBJ, arrays } from '../../../physics/runtime/arrays';
import type { MainModule } from '../../../physics/runtime/loader';

export interface Lean {
  model: MjModel;
  shown?: Shown;
}

/** A box has to have some size, also for a flat shape (m). */
const THIN = 1e-9;

function* elements(mj: MainModule, spec: MjSpec, of: Parameters<MainModule['mjs_firstElement']>[1]): Generator<[MjsElement, number]> {
  for (let el = mj.mjs_firstElement(spec, of); el; el = mj.mjs_nextElement(spec, el)) yield [el, mj.mjs_getId(el)];
}

const alike = (a: ArrayLike<number>, b: ArrayLike<number>): boolean => a.length === b.length && Array.from(a).every((v, i) => v === b[i]);

/** `full` is what `spec` compiles to. It is given back as it is where nothing can be left out. */
export function leanOf(mj: MainModule, spec: MjSpec, full: MjModel): Lean {
  const name = (type: number, id: number) => mj.mj_id2name(full, type, id) ?? '', h: Named = { model: full, name, id: (type, n) => mj.mj_name2id(full, type, n) };
  const m = arrays(full), geoms = readGeoms(h), onlySeen = (g: GeomInfo) => visibleGeom(g) && !m.geom_contype[g.id] && !m.geom_conaffinity[g.id];
  const stay = new Set(geoms.filter((g) => !onlySeen(g)).map((g) => g.mesh)), out = new Map(geoms.filter((g) => g.mesh >= 0 && !stay.has(g.mesh)).map((g) => [g.id, g]));
  if (!out.size) return { model: full };

  const { geom_aabb: extent } = full as unknown as { geom_aabb: Float64Array }, box = extent.slice();
  for (const [el, id] of elements(mj, spec, mj.mjtObj.mjOBJ_GEOM)) {
    const g = out.get(id), its = g && mj.mjs_asGeom(el);
    if (!its) continue;
    const [centre, half] = [0, 3].map((k) => Array.from(box.subarray(6 * id + k, 6 * id + k + 3)) as Vec3);
    its.type = mj.mjtGeom.mjGEOM_BOX;
    its.meshname = '';
    its.mass = 0;
    its.alt.type = mj.mjtOrientation.mjORIENTATION_QUAT;
    its.size.set(half.map((v) => Math.max(v, THIN)));
    its.quat.set(g.quat);
    its.pos.set(add(g.pos, matVec(quatToMat(g.quat), centre)));
  }
  // Some bodies are weighed by all their shapes.
  for (const [el, id] of elements(mj, spec, mj.mjtObj.mjOBJ_BODY)) {
    const its = mj.mjs_asBody(el);
    if (!its || its.explicitinertial || !m.body_mass[id]) continue;
    const of = (a: ArrayLike<number>, n: number) => Array.from({ length: n }, (_, k) => a[n * id + k]);
    its.explicitinertial = true;
    its.mass = m.body_mass[id];
    its.ipos.set(of(m.body_ipos, 3));
    its.iquat.set(of(m.body_iquat, 4));
    its.inertia.set(of(m.body_inertia, 3));
  }
  const gone = [...elements(mj, spec, mj.mjtObj.mjOBJ_MESH)].filter(([, id]) => !stay.has(id));
  for (const [el] of gone) mj.mjs_delete(spec, el);

  const model = compiled(mj, spec), l = model && arrays(model);
  // Only what is looked at may be missing: a robot that weighs something else stays as it was.
  if (!model || !l || !alike(l.body_mass, m.body_mass) || !alike(l.body_inertia, m.body_inertia)) {
    model?.delete();
    return { model: full };
  }
  const meshes = [...new Set([...out.values()].map((g) => g.mesh))];
  const shown: Shown = {
    geoms: new Map([...out].map(([id, { mesh, size, pos, quat }]) => [id, { mesh: meshes.indexOf(mesh), size, pos, quat }])),
    meshes: meshes.map((id) => ({ name: name(OBJ.mesh, id), ...readMesh(h, id) })),
  };
  full.delete();
  return { model, shown };
}

function compiled(mj: MainModule, spec: MjSpec): MjModel | null {
  try {
    return mj.mj_compile(spec);
  } catch {
    return null;
  }
}
