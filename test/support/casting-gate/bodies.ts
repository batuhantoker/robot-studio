/** What is drawn of a robot and what stands for it in the hull, sorted by body. */
import * as THREE from 'three';
import type { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { moduleOf } from '@/cad/assembly/types';
import { hullOf } from '@/cad/common/hull';
import { partOf } from '@/cad/common/part';
import { chainFrames, zeroPose } from '@/core/chain/kinematics/frames';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import type { RobotSpec } from '@/core/robot/schema/types';

/** Each casting's drawn vertices at the zero pose, by module. */
export function drawn(asm: ReturnType<typeof buildSpecAssembly>, spec: RobotSpec) {
  const chain = chainFromSpec(spec);
  asm.update([chainFrames(chain, zeroPose(chain))], 0);
  asm.root.updateMatrixWorld(true);
  const out = new Map<string, THREE.Vector3[]>();
  const p = new THREE.Vector3();
  asm.root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    const id = moduleOf(o) ?? '';
    if (!mesh.isMesh || partOf(o)?.layer !== 'housing' || !(id === 'base' || id.startsWith('link:')) || !mesh.geometry.index) return;
    const pos = mesh.geometry.attributes.position;
    const list = out.get(id) ?? [];
    for (let i = 0; i < pos.count; i++) list.push(p.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld).clone());
    out.set(id, list);
  });
  return out;
}

export function spheresOf(asm: ReturnType<typeof buildSpecAssembly>) {
  const out = new Map<string, { at: THREE.Vector3; r: number }[]>();
  asm.root.traverse((o) => {
    const h = hullOf(o);
    const id = moduleOf(o) ?? '';
    if (h?.shape !== 'sphere') return;
    out.set(id, [...(out.get(id) ?? []), { at: o.getWorldPosition(new THREE.Vector3()), r: h.size[0] }]);
  });
  return out;
}

/** Drawn parts by the chain body that carries them: a drive's fixed half rides its parent, the rest its link. */
export function rigidBodies(asm: ReturnType<typeof buildSpecAssembly>, spec: RobotSpec) {
  const out = new Map<number, THREE.Mesh[]>();
  const add = (k: number, g: THREE.Object3D) => g.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh && !(m as THREE.InstancedMesh).isInstancedMesh && partOf(o)) out.set(k, [...(out.get(k) ?? []), m]);
  });
  const stages = asm.root.children.filter((c) => typeof c.userData.module === 'string');
  for (const s of stages) {
    const id = s.userData.module as string;
    if (id === 'base') add(-1, s);
    else {
      const k = spec.links.findIndex((l) => `joint:${l.name}` === id);
      add(stages.find((x) => x.userData.module === id) === s ? k - 1 : k, s);
    }
  }
  return out;
}
