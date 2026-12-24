/** The room a wheel takes as it turns: gaps between its rollers come round, so other robots see it round. */
import * as THREE from 'three';

const SIDES = 24;

/** A round body about the axle (y) that holds all these points, whatever angle they turn to. */
export function swept(points: ArrayLike<number>): THREE.BufferGeometry {
  // The flat sides of a lathed shape are closer to the axle than its corners.
  const out = 1 / Math.cos(Math.PI / SIDES);
  const all = Array.from({ length: points.length / 3 }, (_, i) => new THREE.Vector2(out * Math.hypot(points[3 * i], points[3 * i + 2]), points[3 * i + 1]));
  all.sort((a, b) => a.y - b.y);
  const outline: THREE.Vector2[] = [];
  for (const p of all) {
    // Whatever a straight line from the one before it passes outside of is no part of the outline.
    for (let [a, b] = outline.slice(-2); b && (b.x - a.x) * (p.y - a.y) <= (p.x - a.x) * (b.y - a.y); [a, b] = outline.slice(-2)) outline.pop();
    outline.push(p);
  }
  return new THREE.LatheGeometry([new THREE.Vector2(0, all[0].y), ...outline, new THREE.Vector2(0, all.at(-1)!.y)], SIDES);
}
