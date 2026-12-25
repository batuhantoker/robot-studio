/** The lathe's working room: the wall the spindle comes through, the covers over the slanted bed, a pan for the chips, and the lamps. */
import * as THREE from 'three';
import { LATHE, onSlope } from '../../../../core/site/machines/lathe/size';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { CAST, LAMP, lit } from '../cnc/fused';
import { outline, sheet, slab } from '../cnc/plates';

const { front: F, back: B, wall, opening: [, RIGHT], roof, lintel, sill, axis, bed } = LATHE;
/** The room's right wall and its floor; the bed's covers go from its upper end to its lower one. */
const SIDE = 0.62, FLOOR = 0.4, SLOPE = { from: -0.62, to: 0.13 };
/** The room along y. */
export const ROOM = [wall - 0.004, SIDE + 0.004] as const;

/** A group whose x goes down the slope and whose z looks out of it, its origin on the spindle's axis. */
export function sloped<T extends THREE.Object3D>(o: T, along = 0, y = 0): T {
  const { x, z } = onSlope(along, 0);
  o.position.set(x, y, z);
  o.rotation.y = Math.PI / 4;
  return o;
}

/** Covers over the ways: ground steel, dulled by coolant. */
export const COVER = () => lit(paint('#868d95', 0.62, 0.35), 0.16);

/** Sheets that overlap like tiles along y, each lifting by `lip`. */
export function tiles(from: number, to: number, n: number, face: number, back: number, lip: number): THREE.Shape {
  const step = (to - from) / n;
  return outline([[from, back], ...Array.from({ length: n }, (_, i): [number, number][] => [[from + i * step, face + lip], [from + (i + 1) * step, face + lip * 0.3]]).flat(), [to, back]]);
}

export function inside(g: THREE.Group): void {
  const white = lit(PAINT.panel(), 0.28), steel = COVER(), dark = PAINT.trim(), back = B + 0.03, high = onSlope(SLOPE.from, -bed), low = onSlope(SLOPE.to, -bed);
  // The wall the spindle comes through, and round the opening the edges of it.
  slab(g, [back, F - 0.07], [wall - 0.004, wall], [FLOOR, lintel - 0.012], lit(PAINT.panel(), 0.2), 0);
  slab(g, [F - 0.072, F - 0.064], [wall - 0.02, wall + 0.012], [sill, lintel - 0.012], dark, 0.002);
  slab(g, [high.x - 0.004, high.x], [wall, SIDE], [high.z - 0.02, 1.575], white, 0);
  slab(g, [high.x, F - 0.045], [SIDE, SIDE + 0.004], [FLOOR, HIGH_INSIDE], white, 0);
  slab(g, [high.x, roof - 0.004], [wall, SIDE], [1.571, 1.577], white, 0);
  slab(g, [F - 0.048, F - 0.044], [RIGHT + 0.006, SIDE], [sill, HIGH_INSIDE], white, 0);

  const slope = sloped(new THREE.Group());
  g.add(slope);
  sheet(slope, 'x', tiles(wall, SIDE, 9, -bed, -bed - 0.03, 0.009), [SLOPE.from, SLOPE.to], steel, 0);
  for (const at of [SLOPE.from + 0.011, SLOPE.to - 0.011]) slab(slope, [at - 0.012, at + 0.012], [wall, SIDE], [-bed - 0.004, -bed + 0.014], lit(PAINT.steel(), 0.08), 0.002);
  // Below it an apron, the pan with its hinged belt, and the inner side of the front.
  slab(g, [low.x - 0.004, low.x + 0.002], [wall, SIDE], [FLOOR, low.z + 0.012], steel, 0);
  sheet(g, 'x', tiles(wall, SIDE, 20, FLOOR + 0.014, FLOOR, 0.012), [low.x, F - 0.09], lit(paint('#6d747c', 0.6, 0.35), 0.12), 0);
  for (const x of [low.x + 0.012, F - 0.1]) slab(g, [x - 0.012, x + 0.012], [wall, SIDE], [FLOOR, FLOOR + 0.04], dark, 0.003);
  sheet(g, 'y', outline([[F - 0.094, FLOOR], [F - 0.088, FLOOR], [F - 0.05, sill - 0.004], [F - 0.05, sill + 0.004], [F - 0.056, sill + 0.004]]), [wall, SIDE], steel, 0);

  lamps(g);
  nose(g);
}

const HIGH_INSIDE = 1.624;

/** One along the edge of the roof, one down the wall on the right. */
function lamps(g: THREE.Group): void {
  slab(g, [roof - 0.055, roof - 0.012], [wall + 0.05, RIGHT + 0.12], [1.55, 1.586], PAINT.trim(), 0.004);
  slab(g, [roof - 0.05, roof - 0.017], [wall + 0.07, RIGHT + 0.1], [1.545, 1.551], LAMP(), 0.001);
  bar(g, 0.013, LAMP(), [0.16, SIDE - 0.02, 1.02], [0.16, SIDE - 0.02, 1.5], 12);
  for (const z of [1.02, 1.5]) slab(g, [0.143, 0.177], [SIDE - 0.037, SIDE + 0.001], [z - 0.014, z + 0.014], PAINT.trim(), 0.003);
}

/** The flange round the spindle, which stands still, and the box with the coolant's hose above it. */
function nose(g: THREE.Group): void {
  const o = new THREE.Group(), m = CAST(), points: [number, number][] = [[0.13, 0], [0.13, 0.016], [0.112, 0.02], [0.106, 0.034], [0.088, 0.036], [0.088, 0.03], [0, 0.03]];
  o.position.set(axis.x, wall, axis.z);
  o.rotation.x = -Math.PI / 2;
  o.add(new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), 48).rotateX(Math.PI / 2), m));
  for (let k = 0; k < 6; k++) {
    const a = ((k + 0.5) * Math.PI) / 3;
    bar(o, 0.0065, PAINT.steel(), [0.121 * Math.cos(a), 0.121 * Math.sin(a), 0.016], [0.121 * Math.cos(a), 0.121 * Math.sin(a), 0.022], 12);
  }
  g.add(o);
}
