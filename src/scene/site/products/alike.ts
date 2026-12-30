/** Draws a product that is like another one: as that is drawn, with every corner where it is on this one. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import type { Product } from '../../../core/site/products/product';
import type { DrawPart } from './draw';

/** A shape in the frame of the whole, drawn out. */
function drawnOut(shape: THREE.BufferGeometry, at: THREE.Matrix4, { moves, turns }: Required<Pick<Product, 'moves' | 'turns'>>): THREE.BufferGeometry {
  const g = shape.clone().applyMatrix4(at), { position, normal } = g.attributes, { index } = g;
  for (let i = 0; i < position.count; i++) {
    const p: Vec3 = [position.getX(i), position.getY(i), position.getZ(i)];
    normal.setXYZ(i, ...turns(p, [normal.getX(i), normal.getY(i), normal.getZ(i)]));
    position.setXYZ(i, ...moves(p));
  }
  // Seen in a mirror, its triangles go round the other way.
  if (at.determinant() < 0 && index) for (let i = 0; i < index.count; i += 3) { const a = index.getX(i); index.setX(i, index.getX(i + 1)); index.setX(i + 1, a); }
  return g;
}

/** `draw` is how the other one is drawn. Each shape is drawn out only once, however often it is there. */
export function drawAlike({ moves, turns }: Product, draw: DrawPart): DrawPart {
  if (!moves || !turns) return draw;
  const kept = new Map<string, THREE.BufferGeometry>();
  return (part, done) => {
    const g = new THREE.Group().add(...draw(part, done)), all: THREE.Mesh[] = [];
    g.updateMatrixWorld(true);
    g.traverse((o) => {
      const { isMesh, geometry, material, matrixWorld, castShadow, receiveShadow, renderOrder } = o as THREE.Mesh;
      if (!isMesh) return;
      const key = `${geometry.uuid} ${matrixWorld.elements.join(' ')}`, shape = kept.get(key) ?? drawnOut(geometry, matrixWorld, { moves, turns }), one = new THREE.Mesh(shape, material);
      kept.set(key, shape);
      Object.assign(one, { castShadow, receiveShadow, renderOrder }).userData.shared = true;
      all.push(one);
    });
    return all;
  };
}
