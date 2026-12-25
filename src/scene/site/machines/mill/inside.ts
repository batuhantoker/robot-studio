/** The mill's working room: bright walls, the ribbed covers over the ways, a floor that slopes to the chip drawer, and the lamps. */
import * as THREE from 'three';
import { DOOR, WALL, cutOf } from '../../../../core/site/machines/cnc/front';
import type { MillSize } from '../../../../core/site/machines/mill/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { CAST, LAMP, lit } from '../cnc/fused';
import { outline, rounded, sheet, slab } from '../cnc/plates';
import { LOW, windowOf } from './housing';

/** Half as wide as the cover over the column's ways is. */
export const WAYS = 0.23;

/** Sheets that overlap like tiles, seen from their side: `from` and `to` along the way they run, their face at `face`, each lifting by `lip`. */
function ribs(from: number, to: number, n: number, face: number, back: number, lip: number): [number, number][] {
  const step = (to - from) / n;
  return [[from, back], ...Array.from({ length: n }, (_, i): [number, number][] => [[from + i * step, face + lip], [from + (i + 1) * step, face + lip * 0.35]]).flat(), [to, back]];
}

export function inside(g: THREE.Group, s: MillSize): void {
  const w = s.width / 2 - WALL, { front: f, back: b, top, axis, sill } = s, wall = lit(PAINT.panel(), 0.24), steel = lit(PAINT.alu(), 0.12);
  const x0 = b + WALL, x1 = f - WALL - 0.002, over = top - 0.032;
  for (const [y0, y1] of [[-w, axis - WAYS], [axis + WAYS, w]] as const) slab(g, [x0 - 0.001, x0 + 0.004], [y0, y1], [LOW + 0.1, over], wall, 0);
  const up = ribs(0.62, over, 11, x0 + 0.006, x0 - 0.01, 0.016).map(([z, x]): [number, number] => [x, z]);
  sheet(g, 'y', outline(up.reverse()), [axis - WAYS, axis + WAYS], steel, 0);
  for (const y of [axis - WAYS, axis + WAYS]) slab(g, [x0, x0 + 0.03], [y - 0.012, y + 0.012], [0.615, over - 0.002], PAINT.steel(), 0.003);

  const [wx, wz] = windowOf(s);
  for (const side of [-1, 1]) {
    const shape = outline([[x0, LOW + 0.2], [x1, LOW + 0.2], [x1, over], [x0, over]]);
    shape.holes.push(rounded(new THREE.Path(), wx, wz, 0.04));
    sheet(g, 'y', shape, side < 0 ? [-w, -w + 0.004] : [w - 0.004, w], wall, 0);
  }
  // The floor falls towards the middle, where the chips drop into the drawer.
  sheet(g, 'x', outline([[-w, LOW + 0.03], [w, LOW + 0.03], [w, 0.7], [axis + 0.3, 0.52], [axis - 0.3, 0.52], [-w, 0.7]]), [x0, x1], steel, 0);
  slab(g, [x1 - 0.004, x1], [-w, w], [0.5, sill - 0.01], wall, 0);
  // Under the roof and behind the front, where the lamps are.
  const [left, right] = cutOf(s), rail = f - DOOR.behind - DOOR.thick - 0.03;
  slab(g, [rail - 0.05, rail], [left, right], [s.lintel + 0.01, s.lintel + 0.05], PAINT.trim(), 0.004);
  slab(g, [rail - 0.046, rail - 0.006], [left + 0.02, right - 0.02], [s.lintel + 0.002, s.lintel + 0.012], LAMP(), 0.002);
  for (const y of [-w + 0.02, w - 0.02]) {
    bar(g, 0.013, LAMP(), [x0 + 0.05, y, 1.05], [x0 + 0.05, y, over - 0.08], 12);
    for (const z of [1.05, over - 0.08]) slab(g, [x0 + 0.033, x0 + 0.067], [Math.max(y - 0.017, -w), Math.min(y + 0.017, w)], [z - 0.014, z + 0.014], PAINT.trim(), 0.003);
  }

  bed(g, s, x0);
}

/** The cast bed with the ways the saddle runs on, under covers that overlap. */
function bed(g: THREE.Group, { front: f, axis }: MillSize, x0: number): void {
  const x1 = f - WALL - 0.06, steel = lit(PAINT.alu(), 0.12);
  slab(g, [x0, x1], [axis - 0.24, axis + 0.24], [0.5, 0.63], CAST(), 0.01);
  const cover = ribs(x0, x1 + 0.002, 9, 0.645, 0.6, 0.012);
  sheet(g, 'y', outline(cover), [axis - 0.2, axis + 0.2], steel, 0);
  for (const y of [axis - 0.215, axis + 0.215]) slab(g, [x0, x1], [y - 0.012, y + 0.012], [0.63, 0.655], PAINT.steel(), 0.003);
  // Where the ball screw of the table's drive ends.
  drum(g, 0.03, 0.02, PAINT.steel(), x1 - 0.03, axis, 0.63);
}
