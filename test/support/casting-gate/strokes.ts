/** Slides at the ends of their travel, and what goes wrong there. */
import * as THREE from 'three';
import type { buildSpecAssembly } from '@/cad/assembly/spec/build';
import { partOf } from '@/cad/common/part';
import { planChain } from '@/cad/parts/castings/plan/chain';
import { chainFrames, zeroPose } from '@/core/chain/kinematics/frames';
import { chainFromSpec } from '@/core/chain/model/from-spec';
import { specDofs } from '@/core/robot/config/pose';
import type { RobotSpec } from '@/core/robot/schema/types';
import { rigidBodies } from './bodies';

/** Every slide at either end of its travel in every combination, the other joints at `home`. */
export function strokeEnds(spec: RobotSpec, home: number[]): number[][] {
  const dofs = specDofs(spec);
  const slides = dofs.flatMap((d, k) => (d.type === 'slide' ? [k] : []));
  return Array.from({ length: 1 << slides.length }, (_, m) => {
    const q = [...home];
    slides.forEach((k, i) => (q[k] = dofs[k].limits[(m >> i) & 1]));
    return q;
  });
}

/** A bar has to stay in its guide and miss its walls at both ends of travel, drawn surfaces included. The hull alone would not show a bar through the wall it was bored for. */
export function strokeFaults(asm: ReturnType<typeof buildSpecAssembly>, spec: RobotSpec): string[] {
  const chain = chainFromSpec(spec);
  asm.update([chainFrames(chain, zeroPose(chain))], 0);
  asm.root.updateMatrixWorld(true);
  const bodies = rigidBodies(asm, spec);
  const found: string[] = [];
  const p = new THREE.Vector3();
  for (const j of planChain(spec).joints) {
    const s = j.slide;
    if (!s) continue;
    const rail = s.form === 'rail';
    const walls = (bodies.get(rail ? j.index : j.index - 1) ?? []).filter((m) => m.userData.field);
    const bars = (bodies.get(rail ? j.index - 1 : j.index) ?? []).filter((m) => ['Rail', 'Quill', 'Rack'].includes(partOf(m)!.label));
    const stage = asm.root.children.filter((c) => c.userData.module === `joint:${j.link.name}`)[rail ? 0 : 1];
    const mine = bars.filter((m) => { let n: THREE.Object3D | null = m; while (n && n !== stage) n = n.parent; return n === stage; });
    if (!mine.length || !walls.length) { found.push(`${j.link.name}: no bar or guide`); continue; }
    for (const q of s.stroke) {
      const engaged = rail ? s.bar[0] <= s.guide[0] + q && s.bar[1] >= s.guide[1] + q : s.bar[0] + q < s.guide[1] && s.bar[1] + q > s.guide[1];
      if (!engaged) found.push(`${j.link.name} leaves its guide at ${q}`);
      const by = j.axis.map((a) => a * (rail ? -q : q));
      for (const bar of mine) for (const wall of walls) {
        const pos = bar.geometry.attributes.position;
        const f = wall.userData.field as (x: number, y: number, z: number) => number;
        let deepest = 0;
        for (let i = 0; i < pos.count; i++) {
          p.fromBufferAttribute(pos, i).applyMatrix4(bar.matrixWorld);
          deepest = Math.min(deepest, f(p.x + by[0], p.y + by[1], p.z + by[2]));
        }
        if (deepest < 0) found.push(`${j.link.name} at ${q}: ${partOf(bar)!.label} in ${partOf(wall)!.label} by ${(deepest * 1000).toFixed(2)} mm`);
      }
    }
  }
  return found;
}
