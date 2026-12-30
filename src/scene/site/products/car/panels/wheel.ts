/** A wheel: tyre, rim with ten spokes in pairs, and its nuts. Its outer side looks along +y, its middle is at 0. And the hub that it is bolted to. */
import type * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { WHEEL } from '../../../../../core/site/products/car/body/surface';
import { even, turned } from '../sheet/forms';
import { Sheet } from '../sheet/sheet';

const { r: R, wide } = WHEEL, H = wide / 2;
/** Of the rim: its edge and the bed behind the spokes (m). */
const RIM = { r: 0.222, bed: 0.205 }, SPOKES = 5;

export function wheel(tyre: THREE.Material, rim: THREE.Material, black: THREE.Material): THREE.Mesh[] {
  const [t, r, b] = [new Sheet(), new Sheet(), new Sheet()], axis: Vec3 = [0, 1, 0], at: Vec3 = [0, 0, 0];
  turned(t, { line: [[RIM.r, -H + 0.002, 0.7], [0.296, -H + 0.008, 0.9], [R, -H + 0.032], [R, H - 0.032], [0.296, H - 0.01], [0.262, H], [RIM.r, H - 0.004, 0.8]], at, axis, sides: 36 });
  turned(r, { line: [[RIM.r, H - 0.004], [RIM.r - 0.007, H - 0.004], [RIM.bed, H - 0.018, 0.8], [RIM.bed - 0.004, -H + 0.01, 0.35], [RIM.r, -H + 0.002, 0.6]], at, axis, sides: 36, sharp: true });
  turned(b, { line: [[RIM.bed, -0.005, 0.5], [0, -0.005, 0.5]], at, axis, sides: 20, sharp: true });
  // Spokes in pairs, broad at the hub, and the hub itself.
  const face = (d: number) => H - 0.014 - 0.022 * Math.max(0, 1 - d / RIM.bed) ** 1.5;
  for (let k = 0; k < SPOKES; k++) for (const s of [1, -1]) {
    const a = Math.PI / 2 + (2 * Math.PI * k) / SPOKES, line = [0.045, 0.1, 0.16, RIM.bed + 0.002], turn = (d: number, off: number, y: number): Vec3 => [d * Math.cos(a) - off * Math.sin(a), y, d * Math.sin(a) + off * Math.cos(a)];
    const mid = (d: number) => s * (0.013 + 0.028 * (d / RIM.bed) ** 1.4), w = (d: number) => 0.0125 - 0.003 * (d / RIM.bed), aside: Vec3 = [-Math.sin(a), 0, Math.cos(a)], flip = (v: Vec3, k2: number): Vec3 => [v[0] * k2, v[1] * k2, v[2] * k2];
    const row = (e: number, deep: number, n: Vec3, shade: number) => line.map((d) => r.corner(turn(d, mid(d) + e * w(d), face(d) - deep), n, shade));
    r.strip(row(-1, 0, [0, 1, 0], 1), row(1, 0, [0, 1, 0], 1)).strip(row(-1, 0.03, [0, -1, 0], 0.4), row(1, 0.03, [0, -1, 0], 0.4));
    for (const e of [1, -1]) r.strip(row(e, 0, flip(aside, e), 0.8), row(e, 0.03, flip(aside, e), 0.35));
  }
  turned(r, { line: [[0, H - 0.06, 0.35], [0.062, H - 0.06, 0.4], [0.062, H - 0.036], [0.05, H - 0.03], [0.03, H - 0.028], [0.028, H - 0.024], [0, H - 0.024]], at, axis, sides: 16 });
  for (const u of even(5).slice(1)) turned(b, { line: [[0.008, H - 0.034], [0.008, H - 0.026], [0, H - 0.026]], at: [WHEEL.nuts * Math.cos(2 * Math.PI * u), 0, WHEEL.nuts * Math.sin(2 * Math.PI * u)], axis, sides: 6, sharp: true });
  return [t.mesh(tyre), r.mesh(rim), b.mesh(black)];
}

/** A brake disc with the axle behind it and five studs before it, which reach into the wheel. */
export function hub(s: Sheet, x: number, side: number): void {
  const at: Vec3 = [x, 0, WHEEL.z], axis: Vec3 = [0, side, 0];
  turned(s, { line: [[0.05, 0.47, 0.5], [0.05, 0.685, 0.6]], at, axis, sides: 12 });
  turned(s, { line: [[0.05, 0.685, 0.6], [0.135, 0.685, 0.6], [0.135, 0.707, 0.8], [0.075, 0.707, 0.7], [0.07, 0.732, 0.8], [0, 0.732, 0.9]], at, axis, sides: 28, sharp: true });
  for (const u of even(5).slice(1)) {
    const [far, high] = [Math.cos(2 * Math.PI * u), Math.sin(2 * Math.PI * u)].map((v) => WHEEL.nuts * v);
    turned(s, { line: [[0.007, 0.732, 0.6], [0.007, 0.785, 0.9], [0, 0.787, 0.9]], at: [x + far, 0, WHEEL.z + high], axis, sides: 5 });
  }
}
