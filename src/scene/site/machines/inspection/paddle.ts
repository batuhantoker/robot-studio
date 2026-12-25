/** The pusher of an inspection station: a rail across the lane on two posts, and the carriage with the paddle that runs along it. The belt is at z = 0. */
import type * as THREE from 'three';
import { HOOD, OUT, PADDLE, edgeOf } from '../../../../core/site/machines/inspection/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { fused } from '../cnc/fused';
import { outline, sheet, slab } from '../cnc/plates';
import { at, beside } from './hood';

const FROM = HOOD.to + 0.002, RAIL = { long: 0.05, z: [0.405, 0.455] } as const;

/** What stands still, with the motor on the side of `hand`. */
export function rail(g: THREE.Group, width: number, hand: number): void {
  const out = edgeOf(width) + 0.073, x: [number, number] = [at(FROM), at(FROM) + 0.026], alu = PAINT.alu(), dark = PAINT.trim(), top = RAIL.z[1];
  slab(g, x, [-out, out], [-0.17, -0.13], alu, 0.002);
  for (const s of [-1, 1]) {
    slab(g, x, beside(s, out - 0.03, out), [-0.172, RAIL.z[0]], alu, 0.002);
    slab(g, [x[0] + 0.009, x[0] + 0.017], beside(s, out - 0.001, out + 0.0006), [-0.13, RAIL.z[0] - 0.03], dark, 0);
    slab(g, [at(FROM) - 0.001, at(FROM) + RAIL.long + 0.001], beside(s, out - 0.002, out + 0.004), RAIL.z, PAINT.plastic(), 0.002);
  }
  slab(g, [at(FROM), at(FROM) + RAIL.long], [0.002 - out, out - 0.002], RAIL.z, alu, 0.002);
  // Its groove in front, and the toothed belt on top that draws the carriage.
  slab(g, [at(FROM) + RAIL.long - 0.001, at(FROM) + RAIL.long + 0.0006], [0.01 - out, out - 0.01], [RAIL.z[0] + 0.02, RAIL.z[1] - 0.02], dark, 0);
  slab(g, [at(FROM) + 0.008, at(FROM) + 0.026], [0.03 - out, out - 0.03], [top, top + 0.004], PAINT.rubber(), 0);
  const [mx, my] = [at(FROM) + 0.019, hand * (out - 0.028)];
  slab(g, [mx - 0.026, mx + 0.026], [my - 0.026, my + 0.026], [top + 0.001, top + 0.03], dark, 0.003, 0.006);
  drum(g, 0.022, 0.062, PAINT.frame(), mx, my, top + 0.03);
  drum(g, 0.0225, 0.01, PAINT.plastic(), mx, my, top + 0.092, 0.019);
}

/** In the middle of the lane; it is the same to the left and to the right, as it pushes both ways. */
export const paddle = (): THREE.Mesh => fused('inspection paddle', (g) => {
  const x = at(FROM) + RAIL.long + 0.002, mid = at(OUT), dark = PAINT.trim(), alu = PAINT.alu(), steel = PAINT.steel(), arm = PADDLE.arm;
  slab(g, [x, x + 0.013], [-0.05, 0.05], [arm + 0.012, RAIL.z[1] + 0.016], dark, 0.002, 0);
  slab(g, [at(FROM) + 0.028, x + 0.013], [-0.05, 0.05], [RAIL.z[1] + 0.0045, RAIL.z[1] + 0.0165], dark, 0.002);
  for (const y of [-0.034, 0.034]) for (const z of [arm + 0.035, RAIL.z[1] - 0.008]) bar(g, 0.0055, steel, [x + 0.012, y, z], [x + 0.017, y, z], 6);
  slab(g, [x + 0.012, mid + 0.02], [-0.018, 0.018], [arm + 0.012, arm + 0.046], alu, 0.002);
  slab(g, [mid + 0.018, mid + 0.023], [-0.018, 0.018], [arm + 0.012, arm + 0.046], PAINT.plastic(), 0.001);
  for (const y of [-0.021, 0.017]) sheet(g, 'y', outline([[x + 0.012, arm + 0.044], [x + 0.085, arm + 0.044], [x + 0.012, arm + 0.1]]), [y, y + 0.004], dark, 0.001);
  // Down to the plate, which has a soft face on both sides.
  const top = PADDLE.low + PADDLE.high, half = PADDLE.long / 2;
  slab(g, [mid - 0.017, mid + 0.017], [-0.012, 0.012], [top - 0.02, arm + 0.014], alu, 0.002);
  slab(g, [mid - half, mid + half], [-0.009, 0.009], [PADDLE.low + 0.002, top], alu, 0.002);
  for (const s of [-1, 1]) {
    slab(g, [mid - half + 0.004, mid + half - 0.004], beside(s, 0.0085, 0.015), [PADDLE.low, top - 0.014], PAINT.rubber(), 0.002);
    bar(g, 0.005, steel, [mid + s * 0.014, 0, 0.235], [mid + s * (half - 0.05), 0, top - 0.002], 10);
  }
  slab(g, [mid - half, mid + half], [-0.0095, 0.0095], [top - 0.001, top + 0.006], PAINT.yellow(), 0.001);
});
