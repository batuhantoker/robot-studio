/** The part of a truck before its forks: drive and battery under a hood, with what sees where it goes and shows what it does. */
import * as THREE from 'three';
import { TRUCK } from '../../../core/site/trucks/body';
import { rounded, sheet, slab } from '../machines/cnc/plates';
import { PAINT, once, paint } from '../paints';
import { bar, block, drum } from '../shapes';

/** Of the hood, one for each look. */
const HOODS = ['#e2711d', '#eab11f', '#2d6ab3', '#3d9156', '#dfe3e6'];
/** From its nose to where the forks begin (m). */
export const NOSE = -TRUCK.long / 2, BACK = NOSE + TRUCK.head;
/** The hood stands on a skirt (m). */
const SKIRT = 0.17, HOOD = 0.9, WIDE = 0.385;

const LIGHTS = { works: '#35c878', waits: '#7fb6ff', blocked: '#ff8a1f' } as const;
export type Tells = keyof typeof LIGHTS;
const shine = (color: string, by = 1.5): THREE.MeshStandardMaterial => once(`truck light ${color} ${by}`, () => new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: by, roughness: 0.4 }));
export const lightOf = (tells: string): THREE.MeshStandardMaterial => shine(LIGHTS[tells as Tells] ?? LIGHTS.waits);

/** Runs all the way round the hood, and says from afar how it is doing. */
export function lightBand(parent: THREE.Object3D): THREE.Mesh {
  const [x0, x1] = [NOSE + 0.005, BACK - 0.025];
  return slab(parent, [x0 - 0.0025, x1 + 0.0025], [-WIDE - 0.0025, WIDE + 0.0025], [0.79, 0.812], lightOf('waits'), 0, 0.0925);
}

/** One that watches the floor at a corner of its nose. */
function scanner(g: THREE.Object3D, y: number): void {
  const x = NOSE + 0.052, yellow = PAINT.yellow();
  drum(g, 0.05, 0.03, yellow, x, y, 0.052);
  drum(g, 0.044, 0.034, paint('#17191c', 0.2), x, y, 0.082);
  drum(g, 0.05, 0.05, yellow, x, y, 0.116);
}

export function drawHousing(g: THREE.Object3D, look: number): void {
  const hood = paint(HOODS[look - 1], 0.42, 0.05), dark = paint('#1d2024', 0.35), trim = PAINT.trim(), steel = PAINT.steel();
  slab(g, [NOSE + 0.014, BACK - 0.03], [-WIDE + 0.012, WIDE - 0.012], [0.035, SKIRT], trim, 0.006, 0.1);
  slab(g, [NOSE + 0.005, BACK - 0.025], [-WIDE, WIDE], [SKIRT, HOOD], hood, 0.02, 0.09);
  for (const s of [-1, 1]) {
    scanner(g, s * 0.348);
    // Head lights, slits for the air, and a button on either side that stops it.
    bar(g, 0.03, dark, [NOSE + 0.02, s * 0.2, 0.27], [NOSE - 0.001, s * 0.2, 0.27], 20);
    bar(g, 0.022, shine('#fff6de', 0.9), [NOSE + 0.02, s * 0.2, 0.27], [NOSE - 0.003, s * 0.2, 0.27], 20);
    for (let i = 0; i < 6; i++) block(g, [0.16, 0.003, 0.008], dark, (NOSE + BACK) / 2, s * WIDE, 0.29 + i * 0.022);
    drum(g, 0.033, 0.014, PAINT.yellow(), BACK - 0.085, s * 0.3, HOOD);
    drum(g, 0.011, 0.014, steel, BACK - 0.085, s * 0.3, HOOD + 0.014);
    drum(g, 0.024, 0.016, PAINT.red(), BACK - 0.085, s * 0.3, HOOD + 0.026, 0.021);
    bar(g, 0.05, PAINT.rubber(), [NOSE + 0.24, s * 0.29 - 0.02, 0.05], [NOSE + 0.24, s * 0.29 + 0.02, 0.05]);
  }
  bar(g, 0.11, PAINT.rubber(), [NOSE + 0.22, -0.035, 0.11], [NOSE + 0.22, 0.035, 0.11], 28);
  sheet(g, 'x', rounded(new THREE.Shape(), [-0.22, 0.22], [0.42, 0.7], 0.05), [NOSE - 0.001, NOSE + 0.02], dark, 0.004);
  slab(g, [NOSE + 0.07, BACK - 0.1], [-0.2, 0.2], [HOOD - 0.004, HOOD + 0.01], dark, 0.004, 0.03);
  slab(g, [NOSE + 0.1, NOSE + 0.2], [-0.085, 0.085], [HOOD + 0.01, HOOD + 0.013], shine('#6fb3e8', 0.55), 0, 0.006);
  // On a mast, so that it sees the hall over all that stands there.
  const x = BACK - 0.16, top = TRUCK.high;
  block(g, [0.042, 0.042, top - HOOD - 0.09], PAINT.alu(), x, 0, HOOD);
  drum(g, 0.05, 0.02, trim, x, 0, top - 0.11);
  drum(g, 0.046, 0.05, paint('#17191c', 0.15), x, 0, top - 0.09);
  drum(g, 0.05, 0.035, hood, x, 0, top - 0.04, 0.043);
}
