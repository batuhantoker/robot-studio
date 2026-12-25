/** A wall as ambient occlusion sees it. Without one, what stands outside would shade through the wall. */
import * as THREE from 'three';
import type { HallSet, Wall } from '../../../../../core/site/building/parts/shell';
import { into } from '../../../../../core/site/frames';
import { once } from '../../../paints';
import { Faces, type Hole } from '../faces';
import { type At, faced, lined } from './lining';

/** Looked at from less than about 15 degrees a plain face turns dark by itself; that is measured at the height of what stands outside (m). */
const STEEP = 0.26, HIGH = 1.5, STEP = 1;

const unseen = () => once('unseen', () => new THREE.MeshBasicMaterial({ colorWrite: false }));

export interface FlatWall {
  mesh: THREE.Mesh;
  /** Leave only the stretch of it that isn't looked along from here, in the frame of the hall. */
  from(eye: THREE.Vector3): void;
}

export function flatWall(set: HallSet, wall: Wall, at: At, [lower, top]: readonly [number, (u: number) => number], holes: readonly Hole[]): FlatWall {
  const faces = new Faces(set), half = wall.length / 2, n = Math.ceil(wall.length / STEP), step = wall.length / n, ends = [0];
  for (let i = 0; i < n; i++) {
    const a = i * step - half, b = a + step;
    faced(faces, faces, at, [a, b], [0, lower, set.height], holes, [], top);
    for (const h of holes) if ((h.from + h.to) / 2 >= a && (h.from + h.to) / 2 < b) lined(faces, faces, at, h, [0, lower]);
    ends.push(faces.count);
  }
  const mesh = faces.mesh(unseen());
  // After the wall itself: the same plane, but for rounding, would hide it in patches.
  mesh.renderOrder = 1;
  return {
    mesh,
    from({ x, y, z }) {
      const p = into(wall.at, { x, y, yaw: 0 }), up = z - HIGH, far = Math.sqrt(Math.max(0, (p.x / STEEP) ** 2 - p.x ** 2 - up ** 2));
      const [a, b] = [Math.ceil((half - p.y - far) / step), Math.floor((half - p.y + far) / step)].map((i) => ends[Math.min(Math.max(i, 0), n)]);
      mesh.geometry.setDrawRange(a, Math.max(0, b - a));
    },
  };
}
