/** Draws a steel column: an H-section on its foot plate, with a yellow guard strapped round it. */
import * as THREE from 'three';
import { COLUMN, type ColumnSet } from '../../../core/site/building/column';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { block, merged } from '../shapes';
import { footPlate, girder } from './hall/made-of/steel';

/** A square ring with round corners. */
function ring(parent: THREE.Object3D, m: THREE.Material, wide: number, hole: number, high: number, z: number): void {
  const path = <T extends THREE.Path>(p: T, half: number, r: number): T => {
    p.moveTo(half - r, -half).absarc(half - r, r - half, r, -Math.PI / 2, 0, false).absarc(half - r, half - r, r, 0, Math.PI / 2, false);
    p.absarc(r - half, half - r, r, Math.PI / 2, Math.PI, false).absarc(r - half, r - half, r, Math.PI, 1.5 * Math.PI, false);
    return p;
  };
  const shape = path(new THREE.Shape(), wide / 2, 0.07);
  shape.holes.push(path(new THREE.Path(), hole / 2, 0.02));
  const soft = high / 12, bevel = { bevelSize: soft, bevelThickness: soft, bevelOffset: -soft, bevelSegments: 2 };
  const mesh = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: high - 2 * soft, curveSegments: 6, ...bevel }), m);
  mesh.position.z = z + soft;
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
}

export const drawColumn: Draw<ColumnSet> = ({ set: { height, guard } }) => {
  const group = new THREE.Group(), steel = PAINT.frame(), { deep, plate, high } = COLUMN;
  girder(group, steel, [0, 0, 0.02], [0, 0, height - 0.02], deep, deep, [1, 0, 0]);
  footPlate(group, steel, plate, plate, 0, 0);
  block(group, [deep + 0.04, deep + 0.04, 0.02], steel, 0, 0, height - 0.02);
  if (guard) {
    const each = high / 3;
    for (let i = 0; i < 3; i++) {
      ring(group, PAINT.yellow(), COLUMN.guard, deep + 0.01, each - 0.012, 0.022 + i * each);
      ring(group, PAINT.plastic(), COLUMN.guard + 0.012, COLUMN.guard - 0.04, 0.045, 0.022 + (i + 0.5) * each - 0.03);
    }
  }
  return { group: merged(group) };
};
