/** A wall as ambient occlusion sees it. Without one, what stands outside would shade through the wall. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type HallSet, type Wall, isEnd, rise } from '../../../../core/site/building/shell';
import { into } from '../../../../core/site/frames';
import { once } from '../../paints';
import { Faces, type Hole } from './faces';

/** Looked at from less than about 15 degrees a plain face turns dark by itself; that is measured at the height of what stands outside (m). */
const STEEP = 0.26, HIGH = 1.5, STEP = 1;

const unseen = () => once('unseen', () => new THREE.MeshBasicMaterial({ colorWrite: false }));

export interface FlatWall {
  mesh: THREE.Mesh;
  /** Leave only the stretch of it that isn't looked along from here, in the frame of the hall. */
  from(eye: THREE.Vector3): void;
}

export function flatWall(set: HallSet, wall: Wall, at: (u: number, v: number) => Vec3, holes: readonly Hole[]): FlatWall {
  const faces = new Faces(set), half = wall.length / 2, n = Math.ceil(wall.length / STEP), step = wall.length / n, ends = [0];
  for (let i = 0; i < n; i++) {
    faces.face(at, [i * step - half, (i + 1) * step - half], [0, set.height], holes, (u) => set.height + (isEnd(wall.side) ? rise(set, u) : 0));
    ends.push(faces.count);
  }
  const mesh = faces.mesh(unseen());
  return {
    mesh,
    from({ x, y, z }) {
      const p = into(wall.at, { x, y, yaw: 0 }), up = z - HIGH, far = Math.sqrt(Math.max(0, (p.x / STEEP) ** 2 - p.x ** 2 - up ** 2));
      const [a, b] = [Math.ceil((half - p.y - far) / step), Math.floor((half - p.y + far) / step)].map((i) => ends[Math.min(Math.max(i, 0), n)]);
      mesh.geometry.setDrawRange(a, Math.max(0, b - a));
    },
  };
}
