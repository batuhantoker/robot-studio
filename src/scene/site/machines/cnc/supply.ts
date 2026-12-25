/** What a machine is fed with at its back: coolant and air. */
import type * as THREE from 'three';
import { PAINT, paint } from '../../paints';
import { bar, block, drum } from '../../shapes';
import { hose, slab } from './plates';

type Span = readonly [from: number, to: number];
type Point = readonly [x: number, y: number, z: number];

/** Where a hose of radius `r` goes into the back of a machine: a collar and a nut. */
export function fitting(g: THREE.Group, r: number, [x, y, z]: Point): void {
  bar(g, r + 0.011, PAINT.trim(), [x + 0.002, y, z], [x - 0.007, y, z], 24);
  bar(g, r + 0.006, PAINT.steel(), [x - 0.007, y, z], [x - 0.026, y, z], 6);
}

/** The coolant's tank with its pump and filter, on castors, so that it can be drawn out and emptied; its hose goes into the machine at `into`. */
export function tank(g: THREE.Group, [x0, x1]: Span, [y0, y1]: Span, into: Point): void {
  const my = (y0 + y1) / 2, m = PAINT.frame(), steel = PAINT.steel();
  slab(g, [x0, x1], [y0, y1], [0.1, 0.44], m, 0.01);
  slab(g, [x0 - 0.012, x1 + 0.012], [y0 - 0.012, y1 + 0.012], [0.435, 0.455], m, 0.003);
  for (const [i, j] of [[x0 + 0.06, y0 + 0.06], [x0 + 0.06, y1 - 0.06], [x1 - 0.06, y0 + 0.06], [x1 - 0.06, y1 - 0.06]]) {
    bar(g, 0.04, PAINT.rubber(), [i, j - 0.014, 0.04], [i, j + 0.014, 0.04], 20);
    block(g, [0.03, 0.05, 0.05], steel, i, j, 0.055);
  }
  // Pump, filter bag housing, and the level glass.
  drum(g, 0.075, 0.02, steel, x0 + 0.14, my + 0.1, 0.455);
  drum(g, 0.062, 0.2, PAINT.blue(), x0 + 0.14, my + 0.1, 0.475);
  for (let k = 0; k < 8; k++) drum(g, 0.066, 0.005, PAINT.blue(), x0 + 0.14, my + 0.1, 0.5 + k * 0.02);
  drum(g, 0.06, 0.03, PAINT.plastic(), x0 + 0.14, my + 0.1, 0.675, 0.05);
  drum(g, 0.085, 0.24, PAINT.alu(), x0 + 0.17, my - 0.13, 0.455);
  drum(g, 0.092, 0.018, steel, x0 + 0.17, my - 0.13, 0.69);
  bar(g, 0.018, steel, [x0 + 0.17, my - 0.13, 0.6], [x0 + 0.14, my + 0.1, 0.58], 14);
  // Straight up out of the lid, over in a bow, and square into the wall.
  const [x, y, z] = into, from = [x0 + 0.2, my - 0.13] as const;
  drum(g, 0.024, 0.02, steel, ...from, 0.705);
  hose(g, 0.016, [[...from, 0.7], [...from, 0.79], [Math.min((from[0] + x) / 2, x - 0.09), (from[1] + y) / 2, (0.83 + z) / 2 + 0.05], [x - 0.07, y, z], [x - 0.004, y, z]], PAINT.rubber());
  fitting(g, 0.016, into);
  slab(g, [x0 - 0.004, x0 + 0.002], [my - 0.012, my + 0.012], [0.16, 0.38], paint('#cfe6ee', 0.2), 0.001);
}

/** The air for jaws and doors is cleaned here: two bowls under a gauge. It hangs on the back at `b`, and its hose goes on by `way`. */
export function air(g: THREE.Group, b: number, y: number, way: readonly Point[]): void {
  const x = b - 0.06;
  slab(g, [b - 0.012, b], [y - 0.13, y + 0.13], [1.0, 1.36], PAINT.alu(), 0.003);
  for (const [i, m] of [[-0.05, paint('#cfd8dc', 0.25)], [0.03, paint('#d8c46a', 0.25)]] as const) {
    block(g, [0.055, 0.06, 0.055], PAINT.trim(), x, y + i, 1.2);
    drum(g, 0.017, 0.075, m, x, y + i, 1.125, 0.024);
    drum(g, 0.02, 0.03, PAINT.trim(), x, y + i, 1.255);
  }
  // The bracket between the two holds them to the plate.
  slab(g, [x - 0.022, b - 0.008], [y - 0.021, y + 0.001], [1.205, 1.25], PAINT.steel(), 0.002);
  bar(g, 0.022, PAINT.panel(), [x - 0.026, y - 0.05, 1.228], [x - 0.042, y - 0.05, 1.228], 20);
  hose(g, 0.008, [[x, y + 0.06, 1.228], [x - 0.01, y + 0.11, 1.2], ...way], PAINT.blue());
}
