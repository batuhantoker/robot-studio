/** Where a tool at work gives off mist, light or sparks. */
import * as THREE from 'three';
import { matVec } from '../../../core/math/linear/mat3';
import { applyTransform } from '../../../core/math/linear/transform';
import { cross } from '../../../core/math/linear/vec';
import { pointsAt } from '../../../core/site/robots/arm/aim';
import type { Arm } from '../../../core/site/robots/arm/types';

/** At the tip of the tool with the arm at `q`: its y the way the tool points, and its x to the side of that. `among` is in the frame of the stage. */
export function glowAt(glow: THREE.Object3D, among: THREE.Object3D, arm: Arm, q: readonly number[]): void {
  const { base } = arm, { p, way, side: across } = pointsAt(arm, q), [out, side] = [way, across].map((v) => matVec(base.R, v));
  among.add(glow);
  glow.position.set(...applyTransform(base, p));
  glow.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...side), new THREE.Vector3(...out), new THREE.Vector3(...cross(side, out))));
}
