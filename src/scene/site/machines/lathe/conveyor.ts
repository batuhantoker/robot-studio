/** The lathe's chip conveyor: a hinged belt in a closed case that climbs out of the base at the right and drops the chips into a bin. */
import * as THREE from 'three';
import { CONVEYOR } from '../../../../core/site/machines/lathe';
import { LATHE } from '../../../../core/site/machines/lathe/size';
import { PAINT, paint } from '../../paints';
import { bar, block } from '../../shapes';
import { outline, sheet, slab } from '../cnc/plates';

const { x: X, to: END, high: HIGH } = CONVEYOR, FROM = LATHE.base[1] - 0.01;
/** Its mouth over the floor, and half the width of the case (m). */
const MOUTH = 1.064, HALF = 0.155;

/** Seen from the front: level out of the base, then up to the head, whose mouth looks down. */
const CASE: [number, number][] = [
  [FROM, 0.3], [1.46, 0.3], [1.5, 0.33], [1.965, 1.26], [1.965, MOUTH], [END, MOUTH], [END, 1.49], [END - 0.08, HIGH], [1.87, HIGH], [1.79, 1.42], [1.335, 0.5], [FROM, 0.5],
];

export function conveyor(g: THREE.Group): void {
  const hull = PAINT.panel(), dark = PAINT.trim(), steel = PAINT.steel(), [mx, my] = CASE.reduce(([a, b], [y, z]) => [a + y / CASE.length, b + z / CASE.length], [0, 0]);
  sheet(g, 'x', outline(CASE), [X - HALF, X + HALF], hull, 0.006);
  // Flanges along both sides, a little inside the edge.
  const rim = outline(CASE.map(([y, z]) => [y + (mx - y) * 0.004, z + (my - z) * 0.004]));
  for (const x of [X - HALF - 0.012, X + HALF - 0.002]) sheet(g, 'x', rim, [x, x + 0.014], dark, 0.003);
  slab(g, [X - HALF + 0.012, X + HALF - 0.012], [1.978, END - 0.012], [MOUTH - 0.003, MOUTH + 0.01], PAINT.rubber(), 0);
  // Covers on the slope, and the motor on the head.
  for (const at of [0.25, 0.62]) {
    const o = new THREE.Group();
    o.position.set(X, 1.335 + (1.79 - 1.335) * at, 0.5 + (1.42 - 0.5) * at);
    o.rotation.x = Math.atan2(1.42 - 0.5, 1.79 - 1.335);
    slab(o, [-HALF + 0.02, HALF - 0.02], [-0.15, 0.15], [-0.002, 0.007], hull, 0.002);
    for (const [i, j] of [[-0.115, -0.13], [0.115, -0.13], [-0.115, 0.13], [0.115, 0.13]]) bar(o, 0.007, steel, [i, j, 0.005], [i, j, 0.011], 14);
    g.add(o);
  }
  const [y, z] = [1.99, 1.45];
  bar(g, 0.062, PAINT.frame(), [X + HALF + 0.01, y, z], [X + HALF + 0.075, y, z], 28);
  bar(g, 0.05, PAINT.blue(), [X + HALF + 0.07, y, z], [X + HALF + 0.2, y, z], 28);
  for (let k = 0; k < 6; k++) bar(g, 0.0535, PAINT.blue(), [X + HALF + 0.085 + k * 0.016, y, z], [X + HALF + 0.09 + k * 0.016, y, z], 28);
  bar(g, 0.052, PAINT.plastic(), [X + HALF + 0.2, y, z], [X + HALF + 0.225, y, z], 28);
  // It stands on two castors, so that it can be drawn out.
  for (const x of [X - 0.11, X + 0.11]) {
    slab(g, [x - 0.018, x + 0.018], [1.36, 1.41], [0.08, 0.31], PAINT.frame(), 0.003);
    bar(g, 0.045, PAINT.rubber(), [x - 0.014, 1.385, 0.045], [x + 0.014, 1.385, 0.045], 24);
    bar(g, 0.02, steel, [x - 0.0155, 1.385, 0.045], [x + 0.0155, 1.385, 0.045], 16);
  }
  bin(g);
}

/** Open at the top, on wheels, with a heap of chips in it. */
function bin(g: THREE.Group): void {
  const m = PAINT.frame(), [y0, y1] = [1.7, 2.2], [x0, x1] = [X - 0.3, X + 0.3], [low, high] = [0.13, 0.72], wall = 0.004, steel = PAINT.steel();
  for (const x of [x0, x1 - wall]) slab(g, [x, x + wall], [y0, y1], [low, high], m, 0);
  for (const y of [y0, y1 - wall]) slab(g, [x0, x1], [y, y + wall], [low, high], m, 0);
  slab(g, [x0, x1], [y0, y1], [low, low + wall], m, 0);
  for (const x of [x0, x1]) bar(g, 0.011, m, [x, y0, high], [x, y1, high], 12);
  for (const y of [y0, y1]) bar(g, 0.011, m, [x0, y, high], [x1, y, high], 12);
  for (const x of [x0 + 0.15, x1 - 0.15]) slab(g, [x - 0.03, x + 0.03], [y0 - 0.006, y1 + 0.006], [low - 0.028, low + 0.001], m, 0.003);
  bar(g, 0.0125, steel, [x1 + 0.05, y0 + 0.06, 0.86], [x1 + 0.05, y1 - 0.06, 0.86], 14);
  for (const y of [y0 + 0.06, y1 - 0.06]) bar(g, 0.0125, steel, [x1 + 0.05, y, 0.86], [x1 + 0.006, y, 0.6], 14);
  for (const x of [x0 + 0.07, x1 - 0.07]) for (const y of [y0 + 0.05, y1 - 0.05]) {
    bar(g, 0.05, PAINT.rubber(), [x, y - 0.016, 0.05], [x, y + 0.016, 0.05], 22);
    block(g, [0.05, 0.05, 0.05], steel, x, y, 0.085);
  }
  // Under the mouth the heap is highest.
  const n = 26, heap = new THREE.PlaneGeometry(x1 - x0 - 0.01, y1 - y0 - 0.01, n, n), p = heap.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)], v = Math.sin(x * 811 + y * 1237) * 43758.5, rough = v - Math.floor(v);
    p.setZ(i, 0.42 + 0.2 * Math.exp(-((x * x) / 0.03 + (y - 0.1) ** 2 / 0.025)) + 0.022 * rough);
  }
  heap.computeVertexNormals();
  const chips = new THREE.Mesh(heap.toNonIndexed(), paint('#b9bec3', 0.4, 0.7));
  chips.geometry.computeVertexNormals();
  chips.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0);
  g.add(chips);
}
