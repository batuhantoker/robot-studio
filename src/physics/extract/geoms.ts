/** Visual geometry of a compiled model: primitives and MuJoCo-processed mesh buffers. */
import type { Mat3 } from '../../core/math/linear/mat3';
import { type Quat, type Transform, compose, quatToMat } from '../../core/math/linear/transform';
import type { Vec3 } from '../../core/math/linear/vec';
import type { Named } from '../model/attached';
import type { ModelHandle } from '../model/handle';
import { GEOM, OBJ, arrays } from '../runtime/arrays';

export interface GeomInfo {
  id: number;
  name: string;
  body: number;
  type: number;
  size: Vec3;
  pos: Vec3;
  quat: Quat;
  rgba: [number, number, number, number];
  mesh: number;
  group: number;
}

export interface MeshBuffers {
  /** Vertices in the mesh frame MuJoCo recentred them to (geom pos/quat compensate). */
  vertices: Float32Array;
  faces: Uint32Array;
}

/** Menagerie convention: groups 0–2 are visual, 3+ collision. */
export const visibleGeom = (g: GeomInfo) => g.group <= 2 && g.type !== GEOM.plane && g.rgba[3] > 0;

export function readGeoms(h: Named): GeomInfo[] {
  const m = arrays(h.model);
  return Array.from({ length: m.ngeom }, (_, id) => {
    const mat = m.geom_matid[id], shown = h.shown?.geoms.get(id);
    const rgbaSource = mat >= 0 ? m.mat_rgba : m.geom_rgba;
    const k = mat >= 0 ? mat : id;
    return {
      id,
      name: h.name(OBJ.geom, id),
      body: m.geom_bodyid[id],
      type: shown ? GEOM.mesh : m.geom_type[id],
      size: shown?.size ?? [m.geom_size[3 * id], m.geom_size[3 * id + 1], m.geom_size[3 * id + 2]],
      pos: shown?.pos ?? [m.geom_pos[3 * id], m.geom_pos[3 * id + 1], m.geom_pos[3 * id + 2]],
      quat: shown?.quat ?? [m.geom_quat[4 * id], m.geom_quat[4 * id + 1], m.geom_quat[4 * id + 2], m.geom_quat[4 * id + 3]],
      rgba: [rgbaSource[4 * k], rgbaSource[4 * k + 1], rgbaSource[4 * k + 2], rgbaSource[4 * k + 3]],
      mesh: shown ? m.nmesh + shown.mesh : m.geom_type[id] === GEOM.mesh ? m.geom_dataid[id] : -1,
      group: m.geom_group[id],
    };
  });
}

/** To be looked at only: robots that are the same have the same ones, where they were compiled beside the page. */
export const meshIn = (h: Named, id: number): Readonly<MeshBuffers> => h.shown?.meshes[id - arrays(h.model).nmesh] ?? readMesh(h, id);

/** Copies, for the reader to change. */
export function readMesh(h: Named, id: number): MeshBuffers {
  const m = arrays(h.model), beside = h.shown?.meshes[id - m.nmesh];
  if (beside) return { vertices: beside.vertices.slice(), faces: beside.faces.slice() };
  const v0 = m.mesh_vertadr[id], nv = m.mesh_vertnum[id];
  const f0 = m.mesh_faceadr[id], nf = m.mesh_facenum[id];
  // Every read of these bindings builds a new heap view, so read each once and copy the slice.
  const vert = m.mesh_vert as Float32Array, face = m.mesh_face as Int32Array;
  return {
    vertices: vert.slice(3 * v0, 3 * (v0 + nv)),
    faces: Uint32Array.from(face.subarray(3 * f0, 3 * (f0 + nf))),
  };
}

/** Where a geom is. For one that is only looked at, MuJoCo knows no more than its box. */
export function geomPose({ data, shown }: Pick<ModelHandle, 'data' | 'shown'>, { id, body, pos, quat }: GeomInfo): Transform {
  const d = data as unknown as Record<'geom_xpos' | 'geom_xmat' | 'xpos' | 'xmat', Float64Array>;
  const at = (p: Float64Array, R: Float64Array, i: number): Transform => ({ p: Array.from(p.subarray(3 * i, 3 * i + 3)) as Vec3, R: Array.from(R.subarray(9 * i, 9 * i + 9)) as Mat3 });
  return shown?.geoms.has(id) ? compose(at(d.xpos, d.xmat, body), { p: pos, R: quatToMat(quat) }) : at(d.geom_xpos, d.geom_xmat, id);
}
