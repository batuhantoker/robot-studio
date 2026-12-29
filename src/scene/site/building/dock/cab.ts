/** The cab of a lorry, seen from its back at `x` on. */
import * as THREE from 'three';
import { LORRY } from '../../../../core/site/building/parts/lorry';
import { outline, rounded, sheet } from '../../machines/cnc/plates';
import { PAINT, once, paint } from '../../paints';
import { bar, block } from '../../shapes';
import { wheelAt } from './wheel';

const { long, wide, high } = LORRY.cab;
/** Its front leans back from here on (m). */
const CHEST = 1.22, LEAN = 0.16;

const pane = () => paint('#1b2329', 0.12, 0.1);
const lens = () => once('lorry lamp', () => new THREE.MeshStandardMaterial({ color: '#f5f7fa', emissive: '#f5f7fa', emissiveIntensity: 0.35, roughness: 0.2 }));

export function drawCab(g: THREE.Group, x: number, skin: THREE.Material): void {
  const front = x + long, half = wide / 2, dark = PAINT.trim(), side = outline([[x, 0.3], [front, 0.3], [front, CHEST], [front - LEAN, high - 0.28], [front - 0.42, high], [x + 0.05, high], [x, high - 0.05]]);
  sheet(g, 'y', side, [-half, half], skin, 0.035);
  sheet(g, 'y', outline([[x + 0.05, 0.06], [front - 0.02, 0.06], [front + 0.02, 0.14], [front + 0.02, 0.42], [x + 0.05, 0.42]]), [-half - 0.004, half + 0.004], dark, 0.02);
  // The windscreen leans with the front, and has a visor over it.
  const lean = Math.atan2(LEAN, high - 0.28 - CHEST), up = (z: number) => front - ((z - CHEST) * LEAN) / (high - 0.28 - CHEST), screen = new THREE.Group();
  sheet(screen, 'x', rounded(new THREE.Shape(), [-half + 0.1, half - 0.1], [0, 0.92], 0.07), [-0.01, 0.008], pane(), 0.004);
  screen.position.set(up(1.3), 0, 1.3);
  screen.rotation.y = -lean;
  g.add(screen);
  block(g, [0.16, wide - 0.2, 0.05], dark, front - 0.1, 0, 2.24).rotation.y = 0.25;
  sheet(g, 'x', rounded(new THREE.Shape(), [-0.72, 0.72], [0.56, 1.08], 0.04), [front - 0.02, front + 0.008], dark, 0.004);
  for (let i = 0; i < 4; i++) block(g, [0.012, 1.3, 0.02], PAINT.alu(), front + 0.01, 0, 0.64 + i * 0.11);
  for (const s of [-1, 1]) {
    const y = s * half, on = (from: number, to: number): [number, number] => (s > 0 ? [y + from, y + to] : [y - to, y - from]);
    sheet(g, 'y', outline([[x + 0.62, 1.32], [front - 0.09, 1.32], [front - 0.2, 2.12], [x + 0.62, 2.12]]), on(-0.01, 0.005), pane(), 0.003);
    // The gaps round its door, its handle and the steps up to it.
    for (const u of [x + 0.54, front - 0.06]) block(g, [0.012, 0.004, 0.86], dark, u, y + s * 0.001, 0.44);
    block(g, [0.16, 0.02, 0.03], dark, x + 0.68, y + s * 0.008, 1.14);
    wheelAt(g, x + 0.86, y + s * 0.006, 0.44);
    sheet(g, 'x', rounded(new THREE.Shape(), s > 0 ? [half - 0.36, half - 0.06] : [0.06 - half, 0.36 - half], [0.2, 0.36], 0.03), [front, front + 0.026], lens(), 0.004);
    bar(g, 0.014, dark, [front - 0.16, y, 2.08], [front - 0.02, y + s * 0.1, 2.08], 8);
    block(g, [0.07, 0.1, 0.42], dark, front - 0.02, y + s * 0.09, 1.66);
  }
}
