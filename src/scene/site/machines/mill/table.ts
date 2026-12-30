/** The mill's table with its slots, the saddle under it, and the vice bolted to it. The middle of the table's top is the origin. */
import type * as THREE from 'three';
import { GOODS } from '../../../../core/site/loose/ready';
import { type MillSize, VICE } from '../../../../core/site/machines/mill/size';
import { PAINT, paint } from '../../paints';
import { bar, drum } from '../../shapes';
import { CAST, lit } from '../cnc/fused';
import { hose, outline, sheet, slab } from '../cnc/plates';

/** Three slots for 16 mm bolts, 110 mm apart: the neck, and the wider part below it that holds the nuts (m). */
const SLOT = { apart: 0.11, neck: 0.008, deep: 0.019, wide: 0.0135, floor: 0.03 };
const HALF = GOODS.blank.size[1] / 2;

const ground = () => lit(paint('#a4abb2', 0.36, 0.7), 0.1);
const cast = CAST;
const bright = () => lit(PAINT.alu(), 0.1);

export function table(g: THREE.Group, s: MillSize): void {
  const w = s.table.w / 2, l = s.table.l / 2, { neck, deep, wide, floor, apart } = SLOT;
  const slot = (x: number): [number, number][] => [[x + neck, 0], [x + neck, -deep], [x + wide, -deep], [x + wide, -floor], [x - wide, -floor], [x - wide, -deep], [x - neck, -deep], [x - neck, 0]];
  sheet(g, 'y', outline([[-w + 0.025, -0.08], [w - 0.025, -0.08], [w - 0.012, -0.045], [w, -0.04], [w, 0], ...[apart, 0, -apart].flatMap(slot), [-w, 0], [-w, -0.04], [-w + 0.012, -0.045]]), [-l, l], ground(), 0.0012);
  for (const y of [-l, l]) {
    const out = Math.sign(y);
    slab(g, [-w + 0.02, w - 0.02], [Math.min(y, y + out * 0.012), Math.max(y, y + out * 0.012)], [-0.085, -0.032], cast(), 0.004);
  }
  vice(g);
}

/** The body with its ways, the jaw that stays, the air cylinder that closes it, and the clamps that hold it on the table. */
function vice(g: THREE.Group): void {
  const y = VICE.wide / 2, long = 0.148, body = 0.062;
  sheet(g, 'x', outline([[-y, 0], [y, 0], [y, 0.014], [y - 0.008, 0.018], [y - 0.008, 0.03], [y - 0.002, 0.034], [y - 0.002, body], [0.017, body], [0.017, body - 0.016], [-0.017, body - 0.016], [-0.017, body], [0.002 - y, body], [0.002 - y, 0.034], [0.008 - y, 0.03], [0.008 - y, 0.018], [-y, 0.014]]), [-long, long], cast(), 0.0015);
  for (const i of [-1, 1]) slab(g, [-long + 0.004, long - 0.004], i < 0 ? [0.004 - y, -0.019] : [0.019, y - 0.004], [body - 0.001, body + 0.0025], ground(), 0.0008);
  bar(g, 0.0085, PAINT.steel(), [-long + 0.02, 0, body - 0.006], [long + 0.004, 0, body - 0.006], 18);
  bar(g, 0.013, PAINT.steel(), [long, 0, body - 0.028], [long + 0.006, 0, body - 0.028], 24);
  bar(g, 0.007, PAINT.rubber(), [long + 0.005, 0, body - 0.028], [long + 0.0065, 0, body - 0.028], 6);
  jaw(g, -1);
  slab(g, [-long - 0.022, 0.03 - long], [-0.045, 0.045], [0.006, 0.078], ground(), 0.004);
  for (const i of [-1, 1]) {
    bar(g, 0.006, PAINT.alu(), [-long, i * 0.026, 0.078], [-long, i * 0.026, 0.09], 10);
    hose(g, 0.004, [[-long, i * 0.026, 0.088], [-long - 0.004, i * 0.03 + 0.014, 0.112], [-long + 0.004, i * 0.02 + 0.12, 0.05], [-0.147, 0.21 + i * 0.006, 0.006], [-0.145, 0.45 + i * 0.006, 0.006]], PAINT.blue());
  }
  for (const [i, j] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const cx = i * SLOT.apart, cy = j * (y + 0.014);
    slab(g, [cx - 0.015, cx + 0.015], [cy - 0.026, cy + 0.022], [0.0185, 0.031], PAINT.trim(), 0.002);
    slab(g, [cx - 0.012, cx + 0.012], [cy + j * 0.012 - 0.008, cy + j * 0.012 + 0.008], [0, 0.0185], PAINT.steel(), 0.002);
    drum(g, 0.0125, 0.0025, PAINT.steel(), cx, cy, 0.031);
    drum(g, 0.0115, 0.012, PAINT.trim(), cx, cy, 0.0335, 0.0115, 6);
    drum(g, 0.006, 0.054, PAINT.steel(), cx, cy, 0, 0.006, 12);
  }
}

/** One jaw with its hardened plate, whose step the part lies on; `side` is where it stands from the part, towards the door or away. */
export function jaw(g: THREE.Group, side: 1 | -1): void {
  const y = VICE.wide / 2, { rest, top } = VICE, plate = 0.012;
  const x = (a: number, b: number): [number, number] => (side > 0 ? [a, b] : [-b, -a]);
  const back = side > 0 ? [[HALF + 0.045, 0.066], [HALF + 0.045, 0.09], [HALF + 0.034, top - 0.003], [HALF + plate, top - 0.003], [HALF + plate, 0.066]] : [[-HALF - 0.045, 0.066], [-HALF - plate, 0.066], [-HALF - plate, top - 0.003], [-HALF - 0.034, top - 0.003], [-HALF - 0.045, 0.09]];
  sheet(g, 'y', outline(back.map(([a, b]): [number, number] => [a, b])), [-y, y], cast(), 0.002);
  slab(g, x(HALF, HALF + plate), [-y, y], [0.066, top], bright(), 0.0012);
  slab(g, x(HALF - 0.006, HALF + 0.002), [-y, y], [0.067, rest], bright(), 0.0008);
  for (const j of [-0.052, 0.052]) {
    bar(g, 0.0065, PAINT.trim(), [side * (HALF + 0.044), j, 0.08], [side * (HALF + 0.0475), j, 0.08], 14);
    bar(g, 0.0033, PAINT.rubber(), [side * (HALF + 0.047), j, 0.08], [side * (HALF + 0.048), j, 0.08], 6);
  }
}

/** Runs to and from the door on the bed and carries the table, which runs across it. */
export function saddle(g: THREE.Group, { table: { z, w } }: MillSize): void {
  const low = 0.665 - z, high = -0.08;
  sheet(g, 'x', outline([[-0.25, low], [0.25, low], [0.25, low + 0.05], [0.2, high], [-0.2, high], [-0.25, low + 0.05]]), [-w / 2 - 0.02, w / 2 + 0.02], cast(), 0.006);
  for (const x of [-w / 2 - 0.026, w / 2 + 0.02]) slab(g, [x, x + 0.006], [-0.24, 0.24], [low - 0.008, low + 0.03], PAINT.rubber(), 0.001);
  for (const x of [-0.09, 0.09]) slab(g, [x - 0.02, x + 0.02], [-0.36, 0.36], [high - 0.022, high - 0.002], PAINT.steel(), 0.003);
}
