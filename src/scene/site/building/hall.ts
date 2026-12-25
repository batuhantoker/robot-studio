/**
 * Draws a hall, and cuts away what stands between it and whoever looks into it from outside or above. All that is seen
 * of it counts as see-through: so far away ambient occlusion only turns to noise on its edges, so it gets flat walls.
 */
import * as THREE from 'three';
import { type HallSet, wallsOf, waysOf } from '../../../core/site/building/parts/shell';
import { type Part, cutFor } from '../../../core/site/building/parts/sight';
import type { Draw } from '../drawing';
import { merged } from '../shapes';
import { drawFloor } from './hall/floor';
import { drawRoof } from './hall/roof/roof';
import { drawWall } from './hall/wall/wall';

export const drawHall: Draw<HallSet> = ({ set, gaps }) => {
  const group = new THREE.Group(), seeThrough = new THREE.Group(), foot = new THREE.Group(), parts = new Map<Part, THREE.Object3D>(), ways = waysOf(set, gaps);
  const flats = wallsOf(set).map((wall) => {
    const { full, flat } = drawWall(set, wall, ways, foot);
    parts.set(wall.side, full);
    group.add(flat.mesh);
    return { side: wall.side, flat };
  });
  if (set.walls === 'all') parts.set('roof', drawRoof(set));
  seeThrough.add(merged(foot), ...parts.values());
  // Light comes in from all sides: a shadow of its own would only lie across the room.
  seeThrough.traverse((o) => void (o.castShadow = false));
  seeThrough.add(drawFloor(set));
  let cut: ReadonlySet<Part> = new Set();
  return {
    group, seeThrough,
    seen(eye) {
      cut = cutFor(set, [eye.x, eye.y, eye.z], cut);
      for (const [part, o] of parts) o.visible = !cut.has(part);
      for (const { side, flat } of flats) {
        flat.mesh.visible = !cut.has(side);
        flat.from(eye);
      }
    },
  };
};
