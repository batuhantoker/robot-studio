/** The tool wheel: ten tools round a hub that slides to the spindle and back. Its middle at the height of the tools' gauge line is the origin. */
import * as THREE from 'three';
import { WHEEL } from '../../../../core/site/machines/mill/size';
import { PAINT } from '../../paints';
import { drum } from '../../shapes';
import { CAST, lit } from '../cnc/fused';
import { outline, sheet, slab, turnedBody } from '../cnc/plates';
import { SPARES } from './tools';

const NOTCH = 0.0295;

const angle = (pocket: number): number => (pocket * 2 * Math.PI) / WHEEL.pockets;

/** The turning part: a disc with a notch for each tool. */
export function wheel(g: THREE.Group): void {
  const rim = WHEEL.r + 0.018, shape = new THREE.Shape(), d = WHEEL.r, half = Math.acos((d * d + rim * rim - NOTCH * NOTCH) / (2 * d * rim));
  // Round the rim; at each tool a bite out of it.
  for (let i = 0; i < WHEEL.pockets; i++) {
    const a = angle(i), from = Math.atan2(rim * Math.sin(-half), rim * Math.cos(half) - d);
    if (i === 0) shape.moveTo(rim * Math.cos(-half), rim * Math.sin(-half));
    shape.absarc(d * Math.cos(a), d * Math.sin(a), NOTCH, a + from, a - from - 2 * Math.PI, true);
    shape.absarc(0, 0, rim, a + half, angle(i + 1) - half, false);
  }
  shape.holes.push(new THREE.Path().absarc(0, 0, 0.05, 0, 2 * Math.PI, true));
  sheet(g, 'z', shape, [-0.0165, -0.0025], lit(PAINT.alu(), 0.08), 0.001, 8);
  turnedBody(g, [[0.12, -0.03], [0.13, -0.026], [0.13, 0.03], [0.122, 0.052], [0.05, 0.058]], lit(PAINT.frame(), 0.25), 0, 0, 40);
  turnedBody(g, [[0, -0.034], [0.12, -0.03]], lit(PAINT.frame(), 0.25), 0, 0, 40);
  for (let i = 0; i < 6; i++) drum(g, 0.005, 0.004, PAINT.steel(), 0.095 * Math.cos((i * Math.PI) / 3), 0.095 * Math.sin((i * Math.PI) / 3), -0.0355, 0.005, 6);
  const free = Array.from({ length: WHEEL.pockets }, (_, i) => i).filter((i) => !(WHEEL.used as readonly number[]).includes(i));
  free.slice(0, SPARES.length).forEach((pocket, i) => {
    const at = new THREE.Group();
    SPARES[i](at);
    at.position.set(WHEEL.r * Math.cos(angle(pocket)), WHEEL.r * Math.sin(angle(pocket)), 0);
    g.add(at);
  });
}

/** What carries it: a slide on the rail along the back wall, `back` metres behind the hub and to its left, a bracket out to the hub, and the motor that turns it. */
export function carriage(g: THREE.Group, back: number): void {
  const cast = CAST();
  sheet(g, 'z', outline([[-back, -0.23], [0.02, -0.055], [0.055, -0.02], [0.055, 0.02], [0.02, 0.055], [-0.03, 0.058], [-back, -0.08]]), [0.066, 0.1], cast, 0.006);
  drum(g, 0.06, 0.012, cast, 0, 0, 0.058);
  drum(g, 0.042, 0.13, PAINT.trim(), 0, 0, 0.1, 0.042, 24);
  drum(g, 0.03, 0.02, PAINT.rubber(), 0, 0, 0.23);
  slab(g, [-back, 0.022 - back], [-0.24, -0.06], [0.03, 0.17], cast, 0.004);
}

/** The rail it slides on, along the wall at `x`, from its place at rest to the spindle's side; `z` is its height there. */
export function rail(g: THREE.Group, x: number, from: number, to: number, z: number): void {
  for (const h of [0.06, 0.14]) slab(g, [x, x + 0.012], [from, to], [z + h - 0.008, z + h + 0.008], PAINT.steel(), 0.002);
}

/** How the wheel is turned when a pocket (or a place between two) meets the spindle, which is beside it along y. */
export const turnFor = (pocket: number): number => Math.PI / 2 - angle(pocket);
