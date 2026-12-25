/** The lathe's chuck and its three jaws. Its face is the origin, z looks out of it along the spindle, and the first jaw is where y looks down: up, once it lies in the machine. */
import * as THREE from 'three';
import { LATHE } from '../../../../core/site/machines/lathe/size';
import { SHAFT } from '../../../../core/site/machines/lathe/turning';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { black } from '../cnc/cutters';
import { lit } from '../cnc/fused';
import { outline, sheet, slab, turnedBody } from '../cnc/plates';

const { chuck: { face, r: R }, nose, jaws } = LATHE, DEEP = face - nose;
export const JAWS = [0, 1, 2].map((i) => -Math.PI / 2 + (i * 2 * Math.PI) / 3);

const ground = () => lit(paint('#aab0b7', 0.28, 0.8), 0.1);

const spun = (g: THREE.Group, points: [number, number][], m: THREE.Material) => turnedBody(g, points, m, 0, 0, 64);

export function chuck(g: THREE.Group): void {
  const m = ground(), dark = PAINT.rubber(), slot = 0.0095, front = 0.02;
  spun(g, [[0.07, -DEEP - 0.01], [R - 0.006, -DEEP], [R - 0.006, -DEEP + 0.018], [R, -DEEP + 0.02], [R, -front]], m);
  spun(g, [[R + 0.0004, -DEEP + 0.034], [R + 0.0004, -DEEP + 0.037]], dark);
  // The face, open where the jaws slide.
  for (const a of JAWS) {
    const o = new THREE.Group(), [from, to] = [Math.PI / 3 - 0.0001, -Math.PI / 3], half = (r: number) => Math.asin(slot / r);
    const piece = new THREE.Shape(), next = Math.PI / 3;
    // Between this slot and the next one, seen from the middle between them.
    piece.moveTo(0.026 * Math.cos(-next + half(0.026)), 0.026 * Math.sin(-next + half(0.026))).lineTo(R * Math.cos(to + half(R)), R * Math.sin(to + half(R)));
    piece.absarc(0, 0, R, to + half(R), from - half(R), false).lineTo(0.026 * Math.cos(next - half(0.026)), 0.026 * Math.sin(next - half(0.026)));
    piece.absarc(0, 0, 0.026, next - half(0.026), -next + half(0.026), true);
    sheet(o, 'z', piece, [-front - 0.001, 0], m, 0.0016, 24);
    bar(o, 0.0068, dark, [0.056, 0, -0.002], [0.056, 0, 0.0004], 18);
    bar(o, 0.0052, m, [0.056, 0, -0.002], [0.056, 0, 0.0002], 6);
    o.rotation.z = a + Math.PI / 3;
    g.add(o);
    const floor = slab(g, [0.02, R - 0.0015], [-slot, slot], [-front - 0.003, -front + 0.004], black(), 0);
    floor.rotation.z = a;
  }
  // A cover in the middle, so that no chips get in.
  spun(g, [[0, -front + 0.012], [0.02, -front + 0.012], [0.024, -front + 0.006], [0.0262, -front]], PAINT.steel());
}

/** Along x, its gripping side cut to the bar; a serrated base in the slot, and on it a softer jaw held by two screws. */
export function jaw(g: THREE.Group): void {
  const { end, r, wide } = jaws, high = end - face, half = wide / 2, a = Math.asin(half / SHAFT.raw), m = lit(paint('#8f969e', 0.42, 0.75), 0.08);
  slab(g, [0.03, r + 0.001], [-0.009, 0.009], [-0.016, 0.0035], ground(), 0.001);
  for (let k = 0; k < 9; k++) slab(g, [0.034 + k * 0.005, 0.0365 + k * 0.005], [-0.0125, 0.0125], [0.0012, 0.0042], black(), 0);
  const plan = (from: number, to: number) => {
    const s = new THREE.Shape(), at = Math.sqrt(from * from - half * half);
    s.moveTo(at, -half).lineTo(to - 0.008, -half).lineTo(to, -half + 0.006).lineTo(to, half - 0.006).lineTo(to - 0.008, half).lineTo(at, half);
    s.absarc(0, 0, from, Math.asin(half / from), -Math.asin(half / from), true);
    return s;
  };
  if (a > 0) sheet(g, 'z', plan(SHAFT.raw, r - 0.012), [0.004, high], m, 0.0008, 12);
  sheet(g, 'z', plan(SHAFT.raw + 0.012, r), [0.004, high - 0.011], m, 0.001, 8);
  for (const x of [0.046, 0.0585]) {
    bar(g, 0.0056, PAINT.rubber(), [x, 0, high - 0.003], [x, 0, high + 0.0003], 20);
    bar(g, 0.0043, m, [x, 0, high - 0.004], [x, 0, high - 0.0005 + 0.0009], 6);
  }
  sheet(g, 'z', outline([[r - 0.011, -0.004], [r - 0.003, -0.004], [r - 0.003, 0.004], [r - 0.011, 0.004]]), [high - 0.0115, high - 0.0105], PAINT.rubber(), 0);
}
