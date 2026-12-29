/** Draws a way into a sorter: two belts that parcels wait on, a reader over them, and narrow belts that lead them at a slant onto the carriers. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { type Plan, along } from '../../../../core/site/belts/sorter/oval';
import { LOOP, READER } from '../../../../core/site/belts/sorter/shape';
import { BESIDE, PARTS, STRIPS, WAITS, WIDTH } from '../../../../core/site/belts/sorter/takes';
import { upon } from '../../../../core/site/frames';
import { PAINT, paint } from '../../paints';
import { bar, block, slab } from '../../shapes';
import { ROLLER, bearings, bed, between, legs, running, sides } from '../belt';
import { placed } from '../parts/guides';
import { loop, oblong, sweep } from '../parts/sweep';

/** From one narrow belt to the next along the edge they begin at, how wide each is, and the radius it turns round at its ends (m). */
const PITCH = 0.11, WIDE = 0.072, NOSE = 0.018;
/** How far the way across leads off that of the loop. */
export const SLANT = Math.atan(BESIDE / (STRIPS.long - STRIPS.bend));
const OUTER = BESIDE + WIDTH / 2 + 0.04, INNER = LOOP.wide / 2 + 0.012;

export interface Ways {
  first(ran: number): void;
  second(ran: number): void;
  strips(ran: number): void;
}

/** The narrow belts, on a table with a guard on its outside. */
function table(g: THREE.Group, height: number): Ways['strips'] {
  const belts = running(1, 1), c = Math.cos(SLANT), s = Math.sin(SLANT), n = Math.floor((OUTER - INNER) / PITCH), from = WAITS + 0.012 + NOSE + (WIDE / 2) * s, last = -INNER - 0.004 - (WIDE / 2) * c - NOSE * s;
  const each = Array.from({ length: n }, (_, i) => -OUTER + 0.05 + (i + 0.5) * PITCH).filter((y) => (last - y) / s > 0.1).map((y) => {
    const long = (last - y) / s, start = { ...upon(height, from, y, SLANT) }, end = { ...upon(height, from + long * c, y + long * s, SLANT) };
    return sweep(loop([start, end], NOSE), oblong(-WIDE / 2, -0.003, WIDE / 2, 0));
  });
  belts.mesh.geometry.dispose();
  belts.mesh.geometry = mergeGeometries(each);
  each.forEach((e) => e.dispose());
  const bend = WAITS + 0.3, end = bend + (OUTER - INNER) / Math.tan(SLANT);
  slab(g, [[WAITS + 0.004, -OUTER], [bend, -OUTER], [end, -INNER], [WAITS + 0.004, -INNER]], 0.02, PAINT.trim(), height - 2 * NOSE - 0.006);
  // The guard on the outside, and the frame below it.
  for (const [[x0, y0], [x1, y1]] of [[[WAITS + 0.004, -OUTER], [bend, -OUTER]], [[bend, -OUTER], [end - 0.06, -INNER - 0.04]]]) {
    const long = Math.hypot(x1 - x0, y1 - y0), yaw = Math.atan2(y1 - y0, x1 - x0);
    block(g, [long, 0.012, 0.2], PAINT.panel(), (x0 + x1) / 2, (y0 + y1) / 2, height - 0.12, yaw);
    block(g, [long, 0.014, 0.01], PAINT.yellow(), (x0 + x1) / 2, (y0 + y1) / 2, height + 0.08, yaw);
  }
  for (const [x, y] of [[bend - 0.05, -OUTER + 0.05], [end - 0.35, -INNER - 0.12]]) {
    block(g, [0.05, 0.05, height - 0.06], PAINT.frame(), x, y);
    block(g, [0.1, 0.1, 0.012], PAINT.frame(), x, y);
  }
  g.add(belts.mesh);
  return belts.ran;
}

function reader(g: THREE.Group, height: number): void {
  const { x, long, wide, high, over, post } = READER, z = height + over;
  for (const s of [1, -1]) {
    const y = -BESIDE + (s * (wide - post)) / 2;
    block(g, [post, post, z], PAINT.frame(), x, y);
    block(g, [0.11, 0.11, 0.012], PAINT.frame(), x, y);
  }
  block(g, [long, wide, high], PAINT.panel(), x, -BESIDE, z);
  block(g, [long + 0.006, wide * 0.6, 0.03], PAINT.blue(), x, -BESIDE, z + high * 0.5);
  block(g, [long * 0.6, wide * 0.7, 0.012], PAINT.plastic(), x, -BESIDE, z - 0.012);
  for (const y of [-0.16, 0.16]) bar(g, 0.022, paint('#2a3f66', 0.15, 0.3), [x, -BESIDE + y, z - 0.012], [x, -BESIDE + y, z - 0.03], 14);
  bar(g, 0.016, PAINT.green(), [x, -BESIDE + wide / 2 - 0.05, z + high], [x, -BESIDE + wide / 2 - 0.05, z + high + 0.04], 12);
}

/** One of them, whose loop begins at `s`; what is returned moves its belts. */
export function drawWayIn(group: THREE.Group, plan: Plan, s: number, height: number): Ways {
  const { x, y, yaw } = along(plan, s), g = placed(group, upon(0, x, y, yaw)), deck = placed(g, upon(0, 0, -BESIDE));
  const belts = [[0, PARTS - 0.012], [PARTS + 0.012, WAITS]].map(([from, to]) => {
    const belt = running(to - from - 2 * ROLLER, WIDTH);
    belt.mesh.position.set((from + to) / 2, 0, height);
    deck.add(belt.mesh);
    bed(deck, between(from + ROLLER, to - ROLLER, height), WIDTH);
    for (const end of [from + ROLLER, to - ROLLER]) bearings(deck, end, WIDTH, height);
    return belt.ran;
  });
  sides(deck, between(0, WAITS, height), WIDTH);
  legs(deck, [0.12, WAITS - 0.08], WIDTH, height - 0.12);
  reader(g, height);
  return { first: belts[0], second: belts[1], strips: table(g, height) };
}
