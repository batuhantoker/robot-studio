/** Draws a marked place: a border, with stripes across it where nothing may stand. */
import * as THREE from 'three';
import type { AreaSet } from '../../../core/site/building/area';
import { LINE } from '../../../core/site/building/lane';
import type { Draw } from '../drawing';
import { LAYER } from './parts/floor-layers';
import { type Corner, clipped, painted } from './parts/floor-paint';

/** From one stripe to the next, across them (m). */
const PITCH = 0.35;

export const drawArea: Draw<AreaSet> = ({ set: { length, width, color, hatched } }) => {
  const rect = (by: number): Corner[] => [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]): Corner => [i * (length / 2 - by), j * (width / 2 - by)]);
  const [out, inner] = [rect(0), rect(LINE)], shapes = out.map((p, i) => [p, out[(i + 1) % 4], inner[(i + 1) % 4], inner[i]]);
  if (hatched) {
    const s = Math.SQRT1_2, free = rect(LINE + 0.03), far = s * (length + width) / 2, n = Math.ceil(far / PITCH);
    for (let i = -n; i <= n; i++) shapes.push(clipped(clipped(free, s, s, i * PITCH - LINE / 2), -s, -s, -i * PITCH - LINE / 2));
  }
  return { group: new THREE.Group(), seeThrough: new THREE.Group().add(painted(shapes, color, LAYER.area)) };
};
