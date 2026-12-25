/** What the lathe stands on: a long dark base on levelling feet, its rim with the coloured line, the gauges for chuck and coolant, and the pedals that open and close the chuck. */
import * as THREE from 'three';
import { LATHE } from '../../../../core/site/machines/lathe/size';
import { PAINT } from '../../paints';
import { bar, drum } from '../../shapes';
import { frame, hose, outline, sheet, slab, turnedBody } from '../cnc/plates';
import { ROOM } from './inside';

const { front: F, back: B, base: [L, R], sill } = LATHE, X = F - 0.022, RIM = sill - 0.1;

export function base(g: THREE.Group): void {
  const dark = PAINT.trim(), seam = PAINT.rubber(), steel = PAINT.steel();
  // Hollow under the opening, where the chips fall: a plate before it and behind it, and a block at either end.
  const [left, right] = ROOM, face = outline([[L, 0.117], [0.855, 0.117], [0.855, 0.235], [R, 0.235], [R, RIM + 0.01], [L, RIM + 0.01]]);
  sheet(g, 'x', face, [X - 0.03, X], dark, 0.012);
  sheet(g, 'x', face, [B + 0.02, B + 0.05], dark, 0.004);
  const block = (from: number, to: number, low: number) => slab(g, [B + 0.048, X - 0.028], [from, to], [low, RIM + 0.009], dark, 0);
  block(L + 0.0005, left, 0.118);
  block(right, 0.8545, 0.118);
  block(0.85, R - 0.0005, 0.2355);
  slab(g, [B + 0.048, X - 0.028], [left - 0.01, right + 0.01], [0.118, 0.2], dark, 0);
  slab(g, [B + 0.06, X - 0.05], [L + 0.06, 0.8], [0.095, 0.12], PAINT.frame(), 0.004);
  const rim = outline([[B, L], [F, L], [F, R], [B, R]]);
  rim.holes.push(new THREE.Path([[B + 0.05, left], [B + 0.05, right], [F - 0.05, right], [F - 0.05, left]].map(([x, y]) => new THREE.Vector2(x, y))));
  sheet(g, 'z', rim, [RIM, sill], PAINT.panel(), 0.01);
  slab(g, [F - 0.002, F + 0.0012], [L + 0.012, R - 0.012], [RIM + 0.028, RIM + 0.04], PAINT.blue(), 0);
  for (const y of [-0.62, 0.05, 0.62]) slab(g, [X - 0.002, X + 0.0012], [y - 0.002, y + 0.002], [0.13, RIM - 0.002], seam, 0);
  for (const y of [-0.585, 0.015, 0.085, 0.585, 0.655, 1.05]) for (const z of [0.27, RIM - 0.05]) bar(g, 0.0085, steel, [X, y, z], [X + 0.003, y, z], 16);
  for (const y of [-0.503, 0.777]) for (const x of [F - 0.1, B + 0.12]) foot(g, x, y);
  gauges(g);
  pedals(g);
  // Where the chips are taken out, or a conveyor comes in.
  slab(g, [0.2, 0.54], [R - 0.004, R + 0.014], [0.27, 0.53], PAINT.frame(), 0.004);
  bar(g, 0.007, steel, [0.31, R + 0.04, 0.44], [0.43, R + 0.04, 0.44], 12);
  for (const x of [0.31, 0.43]) bar(g, 0.006, steel, [x, R + 0.01, 0.44], [x, R + 0.04, 0.44], 10);
}

function foot(g: THREE.Group, x: number, y: number): void {
  const steel = PAINT.steel();
  turnedBody(g, [[0, 0], [0.0635, 0], [0.0635, 0.011], [0.05, 0.016], [0.024, 0.044], [0.017, 0.05]], PAINT.frame(), x, y, 32);
  drum(g, 0.0125, 0.1, steel, x, y, 0.045);
  drum(g, 0.023, 0.015, steel, x, y, 0.06, 0.023, 6);
  slab(g, [x - 0.07, x + 0.08], [y - 0.095, y + 0.095], [0.078, 0.125], PAINT.frame(), 0.008);
}

/** How hard the chuck grips, and how much coolant there is. */
function gauges(g: THREE.Group): void {
  const [y, z] = [-0.79, 0.46], steel = PAINT.steel();
  frame(g, 'x', [y - 0.1, y + 0.1], [z - 0.085, z + 0.085], 0.014, [X - 0.003, X + 0.007], PAINT.frame(), 0.03);
  slab(g, [X, X + 0.002], [y - 0.09, y + 0.09], [z - 0.075, z + 0.075], PAINT.rubber(), 0);
  for (const [i, lean] of [[-0.036, 0.7], [0.036, -0.4]]) {
    bar(g, 0.029, steel, [X, y + i, z + 0.022], [X + 0.012, y + i, z + 0.022], 28);
    bar(g, 0.0255, PAINT.panel(), [X + 0.01, y + i, z + 0.022], [X + 0.0126, y + i, z + 0.022], 28);
    const o = slab(g, [X + 0.0126, X + 0.0136], [-0.0011, 0.0011], [-0.005, 0.019], PAINT.red(), 0);
    o.position.set(0, y + i, z + 0.022);
    o.rotation.x = lean;
    bar(g, 0.011, PAINT.rubber(), [X, y + i, z - 0.045], [X + 0.02, y + i, z - 0.045], 20);
  }
}

function pedals(g: THREE.Group): void {
  const y = -0.33, x = F + 0.02, dark = PAINT.frame();
  slab(g, [x - 0.03, x + 0.1], [y - 0.13, y + 0.13], [0.002, 0.018], dark, 0.004);
  for (const i of [-1, 0, 1]) sheet(g, 'y', outline([[x - 0.03, 0.016], [x + 0.085, 0.016], [x + 0.03, 0.075], [x - 0.03, 0.085]]), [y + i * 0.122 - 0.006, y + i * 0.122 + 0.006], dark, 0.002);
  slab(g, [x - 0.03, x - 0.015], [y - 0.12, y + 0.12], [0.016, 0.085], dark, 0.003);
  bar(g, 0.005, PAINT.steel(), [x - 0.007, y - 0.126, 0.055], [x - 0.007, y + 0.126, 0.055], 12);
  for (const i of [-1, 1]) {
    const o = slab(g, [-0.045, 0.045], [-0.048, 0.048], [-0.004, 0.004], PAINT.yellow(), 0.002);
    o.position.set(x + 0.036, y + i * 0.061, 0.042);
    o.rotation.y = 0.3;
    for (let k = 0; k < 4; k++) {
      const rib = slab(g, [-0.036 + k * 0.022, -0.028 + k * 0.022], [-0.042, 0.042], [0.004, 0.006], PAINT.rubber(), 0);
      rib.position.copy(o.position);
      rib.rotation.copy(o.rotation);
    }
  }
  hose(g, 0.0065, [[x - 0.028, y + 0.05, 0.05], [x - 0.06, y + 0.06, 0.03], [x - 0.12, y + 0.02, 0.05], [x - 0.14, y, 0.13]], PAINT.rubber(), 16);
}
