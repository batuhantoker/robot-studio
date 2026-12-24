/**
 * Keep robots out of the floor. Floating-base robots (legged, humanoid, wheeled) settle so their
 * lowest point rests on the ground, as their real base would; bolted arms only rise while exploded.
 * A carried robot is held where its body pose says, so nothing here moves it.
 */
import type * as THREE from 'three';
import type { Assembly } from '../../cad/assembly/types';
import { type Solid, lowestZ, solids, standing } from '../../cad/common/lowest';

export type Grounding = 'bolted' | 'settle' | 'carried';

/** Lift the holder as its grounding needs; returns the solids as measured with the holder at rest. */
export function groundRobot(holder: THREE.Object3D, assembly: THREE.Object3D, floorZ: number, grounding: Grounding, exploded: boolean): Solid[] {
  holder.position.z = 0;
  holder.updateMatrixWorld(true);
  const list = solids(assembly);
  if (grounding === 'carried' || (grounding === 'bolted' && !exploded)) return list;
  const min = lowestZ(exploded ? list : standing(list));
  if (Number.isFinite(min)) holder.position.z = grounding === 'settle' ? floorZ - min : Math.max(0, floorZ - min);
  return list;
}

/** Stand a robot that isn't driven on the stage's floor: a settled one on its lowest point, any other on the floor it has at home. */
export function groundBystander(holder: THREE.Object3D, assembly: Assembly, floorZ: number, grounding: Grounding): void {
  let low = assembly.floorZ;
  if (grounding === 'settle') {
    holder.updateMatrixWorld(true);
    low = lowestZ(standing(solids(assembly.root))) - holder.position.z;
  }
  if (Number.isFinite(low)) holder.position.z = floorZ - low;
}
