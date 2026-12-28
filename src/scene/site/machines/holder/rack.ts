/** What holds the part: two posts on feet with a tube between them, and struts from there to ribs behind the part, on rubber pads. */
import type * as THREE from 'three';
import { type Vec3, scale, sub } from '../../../../core/math/linear/vec';
import { type Built, RACK } from '../../../../core/site/machines/holder/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { hose, outline, sheet, slab } from '../cnc/plates';

/** Under each foot (m). */
const PAD = { r: 0.032, h: 0.014, in: 0.05 };
/** The ribs: how thick, how far behind the part's back, how far from its edges, and no further apart than that (m). */
const RIB = { r: 0.013, behind: 0.034, edge: 0.07, apart: 0.7 };
/** So many places along a rib, with a pad at every second one. */
const PLACES = 9;

function post(g: THREE.Group, x: number, y: number, top: number): void {
  const { post: wide, foot: { wide: across, high, front, back } } = RACK, half = wide / 2, m = PAINT.frame();
  slab(g, [x - back, x + front], [y - across / 2, y + across / 2], [PAD.h, high], m, 0.004);
  for (const at of [x - back + PAD.in, x + front - PAD.in]) drum(g, PAD.r, PAD.h, PAINT.rubber(), at, y, 0);
  slab(g, [x - half, x + half], [y - half, y + half], [high, top], m, 0.005);
  slab(g, [x - half - 0.002, x + half + 0.002], [y - half - 0.002, y + half + 0.002], [top - 0.004, top + 0.004], PAINT.plastic(), 0.002);
  const rise = Math.min(0.16, top - high - 0.02);
  for (const s of [-1, 1]) sheet(g, 'y', outline([[x + s * half, high], [x + s * (half + 0.13), high], [x + s * (half + 0.13), high + 0.012], [x + s * half, high + rise]]), [y - 0.005, y + 0.005], m, 0.001);
}

/** `thick` is how thick the part is. */
export function rack(g: THREE.Group, { patch, side, tube }: Built, thick: number): void {
  const half = RACK.tube / 2, top = tube.z + half;
  for (const s of [-1, 1]) post(g, tube.x, s * side, top);
  slab(g, [tube.x - half, tube.x + half], [-side, side], [tube.z - half, top], PAINT.alu(), 0.005);
  const n = Math.max(2, Math.ceil((2 * side) / RIB.apart) + 1), edge = RIB.edge / patch.wide;
  for (let i = 0; i < n; i++) {
    const u = 0.5 + ((2 * i) / (n - 1) - 1) * (side / patch.long), at = Array.from({ length: PLACES }, (_, k) => patch.at(u, edge + (k / (PLACES - 1)) * (1 - 2 * edge))), under = (k: number, by: number): Vec3 => sub(at[k].p, scale(at[k].n, thick + by));
    hose(g, RIB.r, at.map((_, k) => under(k, RIB.behind)), PAINT.steel(), 32);
    for (let k = 0; k < PLACES; k += 2) {
      bar(g, 0.006, PAINT.steel(), under(k, RIB.behind), under(k, 0.012), 10);
      bar(g, 0.021, PAINT.rubber(), under(k, 0.013), under(k, 0), 20);
    }
    for (const k of [2, PLACES - 3]) bar(g, 0.014, PAINT.frame(), [tube.x, Math.min(Math.max(at[k].p[1], half - side), side - half), tube.z], under(k, RIB.behind), 14);
  }
}
