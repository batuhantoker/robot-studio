/** A lorry backed up to a dock, its floor as low as that of the hall: a box with its rear doors swung back along its sides. */
import * as THREE from 'three';
import { LORRY } from '../../../../core/site/building/parts/lorry';
import { rounded, sheet } from '../../machines/cnc/plates';
import { PAINT, once, paint } from '../../paints';
import { bar, block } from '../../shapes';
import { drawCab } from './cab';
import { wheelAt } from './wheel';

const { off, long, wide, high, thick, gap } = LORRY;
/** Its box and its cab, for each look. */
const COLORS: readonly (readonly [box: string, cab: string])[] = [['#eceff1', '#2d62a8'], ['#eceff1', '#bd2a31'], ['#eceff1', '#dfa81c'], ['#d6dbde', '#2f7d4c'], ['#2b4f8a', '#e6e9eb'], ['#d9701f', '#3d454d']];
const WHEEL = { r: 0.44, axles: [0.95, 4.35] };

const light = () => once('lorry light', () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#f4f8ff').multiplyScalar(1.6) }));

/** What is seen through the open door. */
function inside(g: THREE.Group): void {
  const x = off + long / 2, clear = long - thick, wall = paint('#dfe4e7', 0.6);
  block(g, [clear, wide - 2 * thick, 0.004], paint('#8f7350', 0.85), x - thick / 2, 0, 0.001);
  for (const s of [-1, 1]) {
    block(g, [clear, 0.004, high - 0.01], wall, x - thick / 2, s * (wide / 2 - thick - 0.002), 0.005);
    for (const z of [0.5, 1.1, 1.7]) block(g, [clear, 0.012, 0.06], PAINT.steel(), x - thick / 2, s * (wide / 2 - thick - 0.01), z);
    const strip = block(g, [clear - 0.8, 0.05, 0.012], light(), x, s * 0.7, high - 0.014);
    strip.castShadow = false;
  }
}

export function drawLorry(g: THREE.Group, look: number): void {
  const [box, cab] = COLORS[look - 1], skin = paint(box, 0.45, 0.05), alu = PAINT.alu(), dark = PAINT.trim(), x = off + long / 2, stripe = paint(cab, 0.45, 0.05);
  inside(g);
  block(g, [long, wide, thick], skin, x, 0, high);
  block(g, [thick, wide - 0.02, high], skin, off + long - thick / 2);
  for (const s of [-1, 1]) {
    const y = s * (wide / 2);
    block(g, [long, thick, high], skin, x, y - s * (thick / 2));
    block(g, [long, 0.012, 0.36], dark, x, y, 0.004);
    block(g, [long, 0.006, 0.16], stripe, x, y, 0.62);
    // Rails along its edges, and corner posts.
    for (const z of [0.36, high - 0.02]) block(g, [long + 0.01, 0.03, 0.074], alu, x, y, z);
    for (const end of [off + 0.04, off + long - 0.04]) block(g, [0.09, 0.034, high + 0.056], alu, end, y);
    for (const axle of WHEEL.axles) wheelAt(g, off + axle, y + s * 0.007, WHEEL.r);
    // A rear door, open all the way round.
    const door = y + s * 0.05;
    block(g, [1.2, 0.03, high - 0.46], skin, off + 0.64, door, 0.43);
    for (const u of [0.42, 0.86]) {
      bar(g, 0.013, PAINT.steel(), [off + u, door + s * 0.03, 0.46], [off + u, door + s * 0.03, high - 0.06], 10);
      for (const z of [0.75, 2.2]) block(g, [0.07, 0.03, 0.05], PAINT.steel(), off + u, door + s * 0.026, z);
    }
    for (const z of [0.8, 1.6, 2.4]) block(g, [0.05, 0.075, 0.09], PAINT.steel(), off + 0.02, y + s * 0.03, z);
  }
  block(g, [gap + 0.1, 0.9, 0.5], dark, off + long + gap / 2 + 0.05, 0, 0.12);
  const plate = sheet(g, 'x', rounded(new THREE.Shape(), [-0.9, 0.9], [0.9, 2.3], 0.05), [off + long, off + long + 0.012], alu, 0.004);
  plate.castShadow = false;
  drawCab(g, off + long + gap, stripe);
}
