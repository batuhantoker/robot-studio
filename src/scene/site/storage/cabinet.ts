/** Draws a cabinet: seven drawers that get taller towards the floor under a rubber mat, or two doors with a handle. */
import * as THREE from 'three';
import { CABINET, type CabinetSet } from '../../../core/site/storage/cabinet';
import type { Draw } from '../drawing';
import { PAINT, paint } from '../paints';
import { bar, block, drum, merged } from '../shapes';
import { drawerFront } from './parts/fronts';

const FRONTS = [0.05, 0.075, 0.075, 0.1, 0.1, 0.2, 0.3];
const COLOR = { blue: () => PAINT.blue(), grey: () => paint('#9aa2aa', 0.5, 0.05) };
/** The fronts and what sticks out of them stay this far behind the edge of the floor it takes (m). */
const BACK = 0.032;

function drawers(group: THREE.Group, m: THREE.Material): void {
  const [deep, wide, high] = CABINET.drawers, body = deep - BACK, base = 0.055, x = -BACK / 2, mat = 0.008;
  block(group, [body - 0.02, wide - 0.03, base], PAINT.trim(), x - 0.01, 0);
  block(group, [body, wide, high - base - mat], PAINT.panel(), x, 0, base);
  block(group, [body - 0.012, wide - 0.036, 0.91], PAINT.trim(), x + 0.0065, 0, base + 0.012);
  let z = high - mat - 0.022;
  for (const h of FRONTS) drawerFront(group, x + body / 2 + 0.001, 0, (z -= h), wide - 0.04, h, m);
  drum(group, 0.011, 0.008, PAINT.steel(), x + body / 2 + 0.003, wide / 2 - 0.035, high - mat - 0.015, 0.011, 16).rotation.y = Math.PI / 2;
  // A rim keeps small things from rolling off the mat.
  block(group, [body - 0.02, wide - 0.02, mat - 0.002], PAINT.rubber(), x, 0, high - mat);
  for (const s of [-1, 1]) block(group, [body, 0.008, mat], PAINT.panel(), x, s * (wide / 2 - 0.004), high - mat);
  block(group, [0.008, wide, mat], PAINT.panel(), x - body / 2 + 0.004, 0, high - mat);
}

function doors(group: THREE.Group, m: THREE.Material): void {
  const [deep, wide, high] = CABINET.doors, body = deep - BACK, base = 0.08, x = -BACK / 2, face = x + body / 2, leaf = wide / 2 - 0.012;
  block(group, [body - 0.03, wide - 0.02, base], PAINT.trim(), x - 0.015, 0);
  block(group, [body, wide, high - base], PAINT.panel(), x, 0, base);
  block(group, [0.002, wide - 0.016, high - base - 0.032], PAINT.trim(), face, 0, base + 0.016);
  for (const s of [-1, 1]) {
    const y = s * (leaf / 2 + 0.0015), tall = high - base - 0.038;
    block(group, [0.018, leaf, tall], m, face + 0.009, y, base + 0.019);
    // A pressed field makes the sheet stiff.
    block(group, [0.003, leaf - 0.12, tall - 0.5], m, face + 0.0185, y, base + 0.27);
    for (const z of [base + 0.1, high - 0.17]) for (let i = 0; i < 4; i++) block(group, [0.002, leaf * 0.42, 0.006], PAINT.trim(), face + 0.0185, y, z + i * 0.018);
    for (const z of [base + 0.14, high / 2, high - 0.2]) drum(group, 0.007, 0.07, PAINT.steel(), face + 0.011, s * (wide / 2 - 0.006), z, 0.007, 10);
  }
  const grip = 0.055, z = 1.02;
  block(group, [0.008, 0.032, 0.17], PAINT.trim(), face + 0.02, grip, z - 0.03);
  bar(group, 0.008, PAINT.steel(), [face + 0.022, grip, z + 0.09], [face + 0.043, grip, z + 0.09], 12);
  block(group, [0.01, 0.02, 0.125], PAINT.steel(), face + 0.04, grip, z - 0.02);
  drum(group, 0.007, 0.004, PAINT.steel(), face + 0.025, grip, z + 0.118, 0.007, 12).rotation.y = Math.PI / 2;
}

export const drawCabinet: Draw<CabinetSet> = ({ set: { type, color } }) => {
  const group = new THREE.Group();
  (type === 'drawers' ? drawers : doors)(group, COLOR[color]());
  return { group: merged(group) };
};
