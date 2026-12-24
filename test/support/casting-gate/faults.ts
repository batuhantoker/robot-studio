/**
 * The checks every casting has to pass, shared by the iiwa's own test and the gate over all designed presets:
 * no feature cuts another, no part lies inside a wall of its own body, no crack shows between two faces.
 */
import * as THREE from 'three';
import type { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { partOf } from '@/cad/common/part';
import { planChain } from '@/cad/parts/castings/plan/chain';
import { shapeSolid } from '@/cad/parts/castings/recipe/shapes';
import { chainFrames, zeroPose } from '@/core/chain/kinematics/frames';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { Vec3 } from '@/core/math/linear/vec';
import type { BodyDesign } from '@/core/robot/schema/design/body';
import type { RobotSpec } from '@/core/robot/schema/types';
import { rigidBodies } from './bodies';

/** Named features of a body that overlap, sampled through each one; only the `host` form is there to be cut. */
export function featureClashes(spec: RobotSpec): string[] {
  const out = new Set<string>();
  const plan = planChain(spec);
  const bodies: [BodyDesign | undefined, Vec3][] = [[spec.design?.base, spec.base], ...spec.links.map((l, k): [BodyDesign | undefined, Vec3] => [spec.design?.links?.[l.name], plan.joints[k].origin])];
  for (const [design, origin] of bodies) {
    const named = (design?.shapes ?? []).filter((s) => s.feature && !s.host).map((op) => ({ op, ...shapeSolid(op, origin) }));
    for (const a of named) for (const b of named) {
      if (a.op.feature === b.op.feature || !a.op.cut) continue;
      const step = a.bound.r / 24;
      for (let x = -a.bound.r; x <= a.bound.r; x += step) for (let y = -a.bound.r; y <= a.bound.r; y += step) for (let z = -a.bound.r; z <= a.bound.r; z += step) {
        const [px, py, pz] = [a.bound.at[0] + x, a.bound.at[1] + y, a.bound.at[2] + z];
        if (pz > origin[2] && a.solid.f(px, py, pz) < -0.0005 && b.solid.f(px, py, pz) < -0.0005) out.add(`${a.op.feature} / ${b.op.feature}`);
      }
    }
  }
  return [...out];
}

/** Parts of one rigid body can overlap with no contact to report: different-module checks never see a trunk through its own collar. */
export function sameBodyOverlaps(asm: ReturnType<typeof buildSpecAssembly>, spec: RobotSpec): string[] {
  const chain = chainFromSpec(spec);
  asm.update([chainFrames(chain, zeroPose(chain))], 0);
  asm.root.updateMatrixWorld(true);
  const found: string[] = [];
  const p = new THREE.Vector3();
  for (const parts of rigidBodies(asm, spec).values()) for (const B of parts) {
    const f = B.userData.field as ((x: number, y: number, z: number) => number) | undefined;
    if (!f) continue;
    for (const A of parts) {
      if (A === B || A.userData.capAs === B) continue;
      const pos = A.geometry.attributes.position;
      let deepest = 0;
      for (let i = 0; i < pos.count; i++) {
        p.fromBufferAttribute(pos, i).applyMatrix4(A.matrixWorld);
        deepest = Math.min(deepest, f(p.x, p.y, p.z));
      }
      if (deepest < -0.0002) found.push(`${partOf(A)!.label} in ${partOf(B)!.label}: ${(deepest * 1000).toFixed(2)} mm`);
    }
  }
  return found;
}

/** Faces are meshed apart and meet at edges, so a gap there would show daylight: an open edge needs another piece's beside it. */
export function crackedCastings(asm: ReturnType<typeof buildSpecAssembly>): string[] {
  const found: string[] = [];
  asm.root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh || !o.userData.field) return;
    const pieces = [o as THREE.Mesh, ...o.parent!.children.filter((c) => c.userData.capAs === o)] as THREE.Mesh[];
    const open = pieces.flatMap((mesh) => {
      const index = mesh.geometry.index!.array;
      const pos = mesh.geometry.attributes.position;
      const edges = new Map<number, number>();
      const n = pos.count;
      for (let i = 0; i < index.length; i += 3) for (let c = 0; c < 3; c++) {
        const [a, b] = [index[i + c], index[i + ((c + 1) % 3)]];
        const key = Math.min(a, b) * n + Math.max(a, b);
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
      return [...edges].filter(([, v]) => v === 1).map(([k]) => {
        const [a, b] = [Math.floor(k / n), k % n];
        return new THREE.Vector3().fromBufferAttribute(pos, a).add(new THREE.Vector3().fromBufferAttribute(pos, b)).multiplyScalar(0.5);
      });
    });
    const cell = 0.002;
    const bins = new Map<string, THREE.Vector3[]>();
    const key = (v: THREE.Vector3, dx = 0, dy = 0, dz = 0) => `${Math.floor(v.x / cell) + dx},${Math.floor(v.y / cell) + dy},${Math.floor(v.z / cell) + dz}`;
    for (const v of open) bins.set(key(v), [...(bins.get(key(v)) ?? []), v]);
    const alone = open.filter((v) => {
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
        for (const w of bins.get(key(v, dx, dy, dz)) ?? []) if (w !== v && w.distanceTo(v) < 0.0035) return false;
      }
      return true;
    });
    if (alone.length / Math.max(1, open.length) >= 0.003) found.push(`${partOf(o)!.label}: ${alone.length} of ${open.length} open edges alone`);
  });
  return found;
}
