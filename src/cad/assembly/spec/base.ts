/** What a robot stands on: its base casting, with a round foot under it where the design shapes none. */
import * as THREE from 'three';
import { type Vec3, add } from '../../../core/math/linear/vec';
import type { RobotSpec } from '../../../core/robot/schema/types';
import type { MaterialSet } from '../../materials/library';
import { type Field, cone, drum, half } from '../../parts/castings/field/primitives';
import { meet, piece } from '../../parts/castings/field/solid';
import type { Plan } from '../../parts/castings/plan/types';
import { type Cast, castBody } from '../../parts/castings/recipe/body';
import { type End, bodyEnds } from '../../parts/castings/recipe/ends';
import { madeParts } from '../../parts/made';

/** `lowest` is how far down the posed robot reaches; `mesh` makes the finished solid's parts, as for any other body. */
export function buildBase(spec: RobotSpec, mats: MaterialSet, plan: Plan, lowest: number, mesh: (cast: Cast, ends: End[]) => THREE.Group | null): { baseSlot: THREE.Group; floorZ: number } {
  const named = spec.design?.paint ?? {};
  const design = spec.design?.base;
  // A rail held by hand-shaped parts leaves the base no end of its own.
  const ends = bodyEnds(plan, -1);
  const [end] = ends;
  const R = end?.side.radius ?? 0;
  const floorZ = Math.min(0, lowest, end ? end.at[2] - R * 0.5 : 0);
  const foot: Field[] = [];
  const bounds: { at: Vec3; r: number }[] = [];
  if (end && !design?.shapes && !design?.made) {
    const ground: Vec3 = [end.at[0], end.at[1], floorZ];
    foot.push(drum(ground, add(ground, [0, 0, R * 0.22]), R * 1.9, R * 0.05), cone(ground, end.at, R * 1.08, R));
    bounds.push({ at: ground, r: R * 1.9 }, { at: end.at, r: R * 1.08 });
  }
  const raw = castBody(ends, spec.base, design, plan.gap, foot, bounds);
  const baseSlot = new THREE.Group();
  if (raw) {
    const floor = piece(half([0, 0, floorZ], [0, 0, -1]));
    const cast = { ...raw, solid: meet(raw.solid, floor), shell: raw.shell && meet(piece(raw.shell), floor).f };
    const g = mesh(cast, ends);
    if (g) {
      baseSlot.add(g);
      // Faces overlap a hair at their edges; here that hair would sit under the floor.
      g.traverse((o) => {
        const p = (o as THREE.Mesh).geometry?.attributes.position;
        if (p) for (let i = 0; i < p.count; i++) if (p.getZ(i) < floorZ) p.setZ(i, floorZ);
      });
    }
  }
  if (design?.made) {
    const made = madeParts(mats, design.made, named);
    made.position.set(...spec.base);
    baseSlot.add(made);
  }
  return { baseSlot, floorZ };
}
