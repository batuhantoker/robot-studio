/** What stands still of a carton sealer: the box with the lower tape head, the bed over it, the roller frames, and the masts. All of it is built with the bed at z = 0. */
import type * as THREE from 'three';
import { APPLY, BASE, BELTS, CUT, ENDS, GATE, LONG, MAST, halfOf } from '../../../../core/site/machines/sealer/size';
import { bearings, between, sides } from '../../belts/belt';
import { PAINT, paint } from '../../paints';
import { bar, block, drum } from '../../shapes';
import { slab } from '../cnc/plates';
import { signs } from '../cnc/signs';
import { switchBox } from '../inline/switch-box';

/** Where the brackets of the side belts reach down through slots in the bed. */
export const SLOTS = [BELTS.from + 0.115, BELTS.to - 0.115] as const;

export const at = (s: number): number => s - LONG / 2;
/** Where the lamps stand. */
export const lampAt = (width: number): [number, number, number] => [at(MAST.at), -(halfOf(width) + MAST.wide / 2), MAST.high + 0.012];

/** The box under the bed, `deep` below it: a dark foot, a door on each side, and the blue line. */
function base(g: THREE.Group, half: number, deep: number): void {
  const x0 = at(BASE.from), x1 = at(BASE.to), hull = PAINT.panel(), dark = PAINT.rubber(), foot = Math.min(0.05, deep / 4), mid = (x0 + x1) / 2;
  slab(g, [x0, x1], [-half, half], [-deep + foot, -0.034], hull, 0.007, 0.02);
  slab(g, [x0 + 0.012, x1 - 0.012], [-half + 0.012, half - 0.012], [-deep, -deep + foot + 0.002], PAINT.trim(), 0.003, 0.02);
  for (const s of [-1, 1] as const) {
    const y = s * half, on = (a: number, b: number): [number, number] => [Math.min(y + s * a, y + s * b), Math.max(y + s * a, y + s * b)];
    slab(g, [x0 + 0.02, x1 - 0.02], on(-0.002, 0.0012), [-0.064, -0.055], PAINT.blue(), 0);
    if (deep < 0.3) continue;
    // The gap round a door, its hinges, its handle, and the slots it breathes through.
    const [a, b, lo, hi] = [mid - 0.27, mid + 0.27, -deep + foot + 0.03, -0.09];
    for (const z of [lo, hi]) slab(g, [a, b], on(-0.002, 0.0008), [z - 0.0015, z + 0.0015], dark, 0);
    for (const x of [a, b]) slab(g, [x - 0.0015, x + 0.0015], on(-0.002, 0.0008), [lo, hi], dark, 0);
    for (const z of [lo + 0.05, hi - 0.05]) slab(g, [a - 0.012, a + 0.012], on(-0.002, 0.007), [z - 0.02, z + 0.02], PAINT.steel(), 0.002);
    slab(g, [b - 0.06, b - 0.035], on(-0.002, 0.006), [(lo + hi) / 2 - 0.05, (lo + hi) / 2 + 0.05], PAINT.trim(), 0.003);
    for (let i = 0; i < 6; i++) slab(g, [a + 0.05, a + 0.2], on(-0.002, 0.001), [lo + 0.03 + i * 0.016, lo + 0.037 + i * 0.016], dark, 0);
  }
}

/** Steel plates with small rollers in them, and between those the slot the lower tape comes up through. */
function bed(g: THREE.Group, half: number): void {
  const x0 = at(ENDS[0]) + 0.004, x1 = at(ENDS[1]) - 0.004, steel = PAINT.steel(), slot = 0.045, wide = (half - slot - 0.05) * 0.62;
  slab(g, [x0, x1], [-half + 0.004, half - 0.004], [-0.036, -0.03], PAINT.rubber(), 0);
  for (const s of [-1, 1]) {
    const y: [number, number] = s > 0 ? [slot, half - 0.006] : [-half + 0.006, -slot];
    slab(g, [x0, x1], y, [-0.031, -0.003], steel, 0.002);
    for (let i = 0; i < 9; i++) {
      const x = x0 + 0.05 + (i * (x1 - x0 - 0.1)) / 8, m = s * (slot + 0.03 + wide / 2);
      block(g, [0.03, wide + 0.008, 0.0004], PAINT.rubber(), x, m, -0.0032);
      bar(g, 0.0115, PAINT.alu(), [x, m - wide / 2, -0.0115], [x, m + wide / 2, -0.0115], 16);
    }
  }
  for (const s of SLOTS) for (const y of [-1, 1]) slab(g, [at(s) - 0.016, at(s) + 0.016], [Math.min(y * 0.07, y * (half - 0.02)), Math.max(y * 0.07, y * (half - 0.02))], [-0.004, -0.0025], PAINT.rubber(), 0);
  for (const s of [APPLY, CUT]) bar(g, 0.02, PAINT.rubber(), [at(s), -0.027, -0.0205], [at(s), 0.027, -0.0205], 20);
  slab(g, [at(APPLY) + 0.03, at(CUT) - 0.03], [-0.024, 0.024], [-0.02, -0.008], PAINT.trim(), 0.003);
}

/** Two dark masts on the sides of the box, each with the rail and the spindle that the head goes up and down on. */
function masts(g: THREE.Group, half: number, deep: number): void {
  const x = at(MAST.at), dark = PAINT.frame(), low = -Math.min(0.2, deep - 0.06);
  for (const s of [-1, 1]) {
    const y = s * (half + MAST.wide / 2), in_ = s * (half - 0.002);
    slab(g, [x - MAST.long / 2, x + MAST.long / 2], [y - MAST.wide / 2, y + MAST.wide / 2], [low, MAST.high], dark, 0.006, 0.01);
    slab(g, [x - 0.07, x + 0.07], [y - MAST.wide / 2 - 0.0004, y + MAST.wide / 2 + 0.003], [low - 0.012, low + 0.012], PAINT.trim(), 0.003);
    slab(g, [x - 0.014, x + 0.014], [Math.min(in_, in_ - s * 0.01), Math.max(in_, in_ - s * 0.01)], [0.03, MAST.high - 0.02], PAINT.alu(), 0.002);
    bar(g, 0.007, PAINT.steel(), [x + 0.03, in_ - s * 0.006, 0.03], [x + 0.03, in_ - s * 0.006, MAST.high - 0.02], 12);
    slab(g, [x - MAST.long / 2 - 0.004, x + MAST.long / 2 + 0.004], [y - MAST.wide / 2 - 0.012, y + MAST.wide / 2 + 0.004], [MAST.high, MAST.high + 0.012], PAINT.trim(), 0.003, 0.01);
  }
  // The motor that turns the spindles, on top of the far one.
  drum(g, 0.03, 0.1, PAINT.trim(), x + 0.005, half + MAST.wide / 2, MAST.high + 0.012);
  drum(g, 0.031, 0.02, PAINT.plastic(), x + 0.005, half + MAST.wide / 2, MAST.high + 0.112, 0.024);
}

export function body(g: THREE.Group, width: number, deep: number): void {
  const half = halfOf(width);
  base(g, half, deep);
  bed(g, half);
  masts(g, half, deep);
  for (const [from, to] of [[0, BASE.from + 0.002], [BASE.to - 0.002, LONG]] as const) sides(g, between(at(from), at(to), 0), width);
  for (const s of [0.045, LONG - 0.045]) bearings(g, at(s), width, 0);
  // A cross bar under each end of the rollers holds the two sides together.
  for (const s of [0.1, LONG - 0.1]) block(g, [0.03, width, 0.03], PAINT.alu(), at(s), 0, -0.115);
  slab(g, [at(GATE) - 0.012, at(GATE) + 0.004], [-half + 0.02, half - 0.02], [-0.03, -0.006], PAINT.trim(), 0.002);
  if (deep > 0.24) switchBox(g, at(BASE.from + 0.09), -half, -0.012, -1);
  if (deep > 0.3) signs(turnedTo(g, at(BASE.to - 0.075), -half), 0, 0, -0.115);
  block(g, [0.05, 0.002, 0.026], paint('#c9ced3', 0.4, 0.4), at(BASE.to - 0.075), -half - 0.0006, -deep + 0.09);
}

/** A frame whose x looks to the right of the way, at a place on that side. */
function turnedTo(g: THREE.Group, x: number, y: number): THREE.Group {
  const side = g.clone(false) as THREE.Group;
  side.position.set(x, y, 0);
  side.rotation.z = -Math.PI / 2;
  g.add(side);
  return side;
}
