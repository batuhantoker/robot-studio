/** Draws the lines of a marked way, or the stripes of a crossing. */
import * as THREE from 'three';
import { LINE, type LaneSet, round } from '../../../core/site/building/lane';
import type { Draw } from '../drawing';
import { LAYER } from './parts/floor-layers';
import { type Corner, painted } from './parts/floor-paint';

/** A stripe of a crossing and the gap after it, along the way (m). */
const STRIPE = 0.3, GAP = 0.3;

export const drawLane: Draw<LaneSet> = ({ set: { width, style, color }, path }) => {
  const { corners, closed } = round(path), n = corners.length - 1, shapes: Corner[][] = [];
  const legs = Array.from({ length: n }, (_, i) => {
    const [[x0, y0], [x1, y1]] = [corners[i], corners[i + 1]], long = Math.hypot(x1 - x0, y1 - y0);
    return { x: x0, y: y0, long, u: [(x1 - x0) / long, (y1 - y0) / long] as const };
  });
  /** Where a line `off` to the left of the way passes a corner of it: on the line that halves the turn, but not far out where the turn is sharp. */
  const beside = (i: number, off: number): Corner => {
    const before = legs[i > 0 ? i - 1 : closed ? n - 1 : 0].u, after = legs[i < n ? i : closed ? 0 : n - 1].u;
    const [x, y] = [-before[1] - after[1], before[0] + after[0]], half = Math.hypot(x, y) / 2, [u, v] = half > 0.05 ? [x / 2 / half, y / 2 / half] : [-before[1], before[0]];
    const by = off / Math.max(half, 0.4);
    return [corners[i][0] + u * by, corners[i][1] + v * by];
  };
  legs.forEach(({ x, y, long, u: [a, b] }, i) => {
    if (style === 'zebra') {
      // Stripes keep off the corners, where those of two legs would lie on each other.
      const off = (j: number) => {
        const other = closed ? legs[(j + n) % n] : legs[j];
        return other ? Math.min(long / 2, (width / 2) * Math.tan(Math.acos(Math.max(-0.9, Math.min(1, other.u[0] * a + other.u[1] * b))) / 2)) : 0;
      };
      const from = off(i - 1), free = long - from - off(i + 1), count = Math.max(1, Math.round((free + GAP) / (STRIPE + GAP))), pitch = count > 1 ? (free - STRIPE) / (count - 1) : 0;
      if (free >= STRIPE) for (let k = 0; k < count; k++) {
        const s = from + (count > 1 ? k * pitch : (free - STRIPE) / 2);
        shapes.push([[s, -width / 2], [s + STRIPE, -width / 2], [s + STRIPE, width / 2], [s, width / 2]].map(([p, q]): Corner => [x + a * p - b * q, y + b * p + a * q]));
      }
    } else for (const [right, left] of [[width / 2, width / 2 + LINE], [-width / 2 - LINE, -width / 2]]) {
      shapes.push([beside(i, right), beside(i + 1, right), beside(i + 1, left), beside(i, left)]);
    }
  });
  return { group: new THREE.Group(), seeThrough: new THREE.Group().add(painted(shapes, color, LAYER.lane)) };
};
