/** The object a task moves, drawn as a stage prop: a painted block, a drinks can, a taped carton, a steel plate, fruit, or a car's wheel. */
import * as THREE from 'three';
import { setFromTransform } from '../../cad/common/orient';
import { block } from '../../cad/parts/shapes/blocks';
import type { Transform } from '../../core/math/linear/transform';
import type { TaskObject } from '../../core/task/types';
import { PALETTE } from '../stage/palette';
import { carton } from './carton';
import { pumpkin, tomato } from './fruit';
import { matte } from './paint';
import { steelPlate } from './plate';
import { carWheel } from './wheel';

const LOOKS = { carton, plate: steelPlate, tomato, pumpkin, wheel: carWheel };

function meshes(o: TaskObject): THREE.Mesh[] {
  const [x, y, z] = o.size;
  if (o.kind === 'block') return [new THREE.Mesh(block(x, y, z), matte(o.color ?? '#e0782e', 0.45))];
  if (o.kind === 'can') {
    const body = new THREE.CylinderGeometry(x / 2, x / 2, z, 40).rotateX(Math.PI / 2);
    const band = new THREE.CylinderGeometry(x / 2 + 1e-4, x / 2 + 1e-4, z * 0.45, 40, 1, true).rotateX(Math.PI / 2);
    return [new THREE.Mesh(body, matte('#c9ced5', 0.3, 0.85)), new THREE.Mesh(band, matte(PALETTE.accent, 0.5))];
  }
  return LOOKS[o.kind](o.size);
}

export class TaskProp {
  readonly group = new THREE.Group();

  set(o: TaskObject | null): void {
    this.clear();
    for (const m of o ? meshes(o) : []) {
      m.castShadow = m.receiveShadow = true;
      this.group.add(m);
    }
  }

  place(pose: Transform): void {
    setFromTransform(this.group, pose);
  }

  clear(): void {
    for (const m of this.group.children as THREE.Mesh[]) {
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.group.clear();
  }
}
