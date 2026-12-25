/** The upper tape head of a carton sealer with the bridge it hangs from, and its roll of tape. The top of the carton is at z = 0. */
import * as THREE from 'three';
import { APPLY, CUT, MAST, SKI, TAPE, halfOf } from '../../../../core/site/machines/sealer/size';
import { TAPED } from '../../goods/carton';
import { PAINT, paint } from '../../paints';
import { bar, block } from '../../shapes';
import { fused } from '../cnc/fused';
import { outline, rounded, sheet, slab } from '../cnc/plates';
import { ARM } from './arms';
import { at } from './body';

/** The middle of the roll over the carton, and the bridge. */
const ROLL = 0.31 + TAPE.r, BRIDGE = [0.2, 0.28] as const, HALF = 0.0345;
/** The roller that leads the tape down to the first arm. */
const GUIDE = { s: MAST.at - TAPE.r + 0.011, z: 0.185, r: 0.011 } as const;

/** Two dark plates with the rollers and the knife between them, and a runner on each side that presses the flaps down. */
function cassette(g: THREE.Group): void {
  const from = APPLY - 0.045, to = CUT + 0.05, dark = PAINT.trim(), steel = PAINT.steel();
  const side = outline([[at(from), 0.02], [at(from) + 0.012, 0.012], [at(to) - 0.012, 0.012], [at(to), 0.02], [at(to), 0.115], [at(to) - 0.03, 0.145], [at(GUIDE.s) + 0.045, 0.145], [at(GUIDE.s) + 0.022, 0.2], [at(GUIDE.s) - 0.018, 0.2], [at(from), 0.13]]);
  for (const s of [-1, 1]) {
    const y = (a: number, b: number): [number, number] => [Math.min(s * a, s * b), Math.max(s * a, s * b)];
    sheet(g, 'y', side, y(HALF, HALF + 0.005), dark, 0.0015);
    for (const [x, z] of [[APPLY, ARM.up], [CUT, ARM.up], [from + 0.03, 0.115], [to - 0.03, 0.115]]) bar(g, 0.007, steel, [at(x), s * (HALF + 0.004), z], [at(x), s * (HALF + 0.0085), z], 6);
    // The runner is bent up in front, where the flaps come under it.
    const run = [[SKI[0], 0.031], [SKI[1], 0.0006], [CUT + 0.1, 0.0006], [CUT + 0.1, 0.0036], [SKI[1], 0.0036], [SKI[0], 0.034]] as const;
    sheet(g, 'y', outline(run.map(([x, z]): [number, number] => [at(x), z])), y(0.046, 0.072), PAINT.alu(), 0);
    for (const x of [APPLY - 0.02, CUT + 0.02]) {
      slab(g, [at(x) - 0.012, at(x) + 0.012], y(0.055, 0.061), [0.003, 0.07], steel, 0.001);
      slab(g, [at(x) - 0.012, at(x) + 0.012], y(HALF + 0.004, 0.061), [0.064, 0.07], steel, 0.001);
    }
  }
  // The rod that joins the arms, and the guard over the knife.
  bar(g, 0.004, steel, [at(APPLY), 0.02, 0.09], [at(CUT), 0.02, 0.09], 10);
  slab(g, [at(APPLY) + 0.108, at(APPLY) + 0.132], [-0.026, 0.026], [0.034, 0.075], PAINT.yellow(), 0.002);
  for (const x of [from + 0.03, to - 0.03]) bar(g, 0.005, steel, [at(x), -HALF, 0.115], [at(x), HALF, 0.115], 10);
}

/** The bridge between the masts, what hangs on it, and the arm that holds the roll. */
function bridge(g: THREE.Group, width: number): void {
  const x = at(MAST.at), half = halfOf(width), [low, high] = BRIDGE, dark = PAINT.frame();
  slab(g, [x - 0.03, x + 0.03], [-half + 0.014, half - 0.014], [low, high], dark, 0.005);
  slab(g, [x - 0.0312, x - 0.029], [-half + 0.05, half - 0.05], [(low + high) / 2 - 0.004, (low + high) / 2 + 0.004], PAINT.blue(), 0);
  for (const s of [-1, 1]) slab(g, [x - 0.042, x + 0.042], [Math.min(s * (half - 0.004), s * (half - 0.034)), Math.max(s * (half - 0.004), s * (half - 0.034))], [low - 0.02, high + 0.02], PAINT.trim(), 0.004);
  slab(g, [x - 0.05, x + 0.05], [-0.03, 0.03], [0.13, low + 0.002], PAINT.trim(), 0.003);
  slab(g, [x - 0.026, x + 0.026], [0.032, 0.039], [low + 0.01, ROLL + 0.02], PAINT.alu(), 0.002, 0.012);
  bar(g, 0.009, PAINT.steel(), [x, -0.034, ROLL], [x, 0.043, ROLL], 16);
  bar(g, 0.016, PAINT.trim(), [x, -0.028, ROLL], [x, -0.036, ROLL], 24);
}

export const head = (width: number): THREE.Mesh => fused(`sealer head ${halfOf(width)}`, (g) => {
  cassette(g);
  bridge(g, width);
  const x = at(GUIDE.s), tape = paint(TAPED, 0.5);
  bar(g, GUIDE.r, PAINT.alu(), [x, -HALF, GUIDE.z], [x, HALF, GUIDE.z], 20);
  // The tape comes straight down off the roll, and behind the guide on to the first arm.
  block(g, [0.0009, TAPE.wide, ROLL - GUIDE.z], tape, x - GUIDE.r - 0.0005, 0, GUIDE.z);
  sheet(g, 'y', outline([[x - GUIDE.r - 0.001, GUIDE.z], [x - GUIDE.r, GUIDE.z], [at(APPLY) - 0.0065, ARM.up], [at(APPLY) - 0.0075, ARM.up]]), [-TAPE.wide / 2, TAPE.wide / 2], tape, 0);
});

/** A roll of brown tape on its card core, turning about its middle at the origin; the hub shows that it turns. */
export function roll(): THREE.Mesh {
  const o = fused('sealer roll', (g) => {
    const ring = (outer: number, inner: number, half: number, m: THREE.Material, edge = 0) => {
      const shape = new THREE.Shape().absarc(0, 0, outer, 0, 2 * Math.PI, false);
      shape.holes.push(new THREE.Path().absarc(0, 0, inner, 0, 2 * Math.PI, true));
      sheet(g, 'y', shape, [-half, half], m, edge, 40);
    };
    ring(TAPE.r, TAPE.core, TAPE.wide / 2, paint(TAPED, 0.5), 0.001);
    ring(TAPE.core + 0.0005, TAPE.core - 0.005, TAPE.wide / 2 + 0.001, PAINT.card());
    ring(TAPE.core - 0.005, 0.01, 0.018, PAINT.plastic());
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3, spoke = rounded(new THREE.Shape(), [0.012, TAPE.core - 0.007], [-0.004, 0.004], 0.003);
      const o = sheet(g, 'y', spoke, [-0.0205, 0.0205], PAINT.alu(), 0.0005);
      o.rotation.y = a;
    }
  });
  o.position.set(at(MAST.at), 0, ROLL);
  return o;
}
