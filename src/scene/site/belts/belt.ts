/** Draws a belt conveyor: the belt over its end rollers, side frames, a drive under it and legs with feet. */
import * as THREE from 'three';
import { type BeltMemory, legsOf } from '../../../core/site/belts/belt';
import type { Draw, Drawing } from '../drawing';
import { PAINT, picture } from '../paints';
import { bar, block, drum, merged, moving } from '../shapes';

const ROLLER = 0.045;
const SIDE = 0.04;
/** Length of belt one repeat of its picture covers (m). */
const TILE = 0.8;

/** Dark rubber with a fine weave, and a splice across it so that its travel can be seen. */
const weave = () => picture('belt', 256, 64, (g) => {
  g.fillStyle = '#2b2e32';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = 0; x < 256; x += 8) for (let y = (x / 8) % 2 ? 0 : 4; y < 64; y += 8) g.fillRect(x, y, 4, 4);
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(4, 0, 3, 64);
});

/** The belt's own surface, whose picture runs with it. */
export function running(length: number, width: number): { mesh: THREE.Mesh; ran(m: number): void } {
  const map = weave().clone();
  map.repeat.set(length / TILE, 1);
  const mesh = moving(new THREE.Mesh(new THREE.PlaneGeometry(length, width), new THREE.MeshStandardMaterial({ map, roughness: 0.86 })));
  mesh.receiveShadow = true;
  return { mesh, ran: (m) => (map.offset.x = -((m / TILE) % 1)) };
}

/** Legs in pairs with a brace between them and feet on the floor. */
export function legs(parent: THREE.Object3D, xs: readonly number[], width: number, height: number): void {
  for (const x of xs) {
    for (const side of [-1, 1]) {
      block(parent, [0.05, 0.04, height - 0.03], PAINT.alu(), x, side * (width / 2 + SIDE / 2), 0.03);
      drum(parent, 0.035, 0.03, PAINT.plastic(), x, side * (width / 2 + SIDE / 2), 0, 0.022);
    }
    block(parent, [0.03, width, 0.04], PAINT.alu(), x, 0, height * 0.35);
  }
}

export const drawBelt: Draw<{ length: number; width: number; height: number }, BeltMemory> = ({ set: { length, width, height } }): Drawing<BeltMemory> => {
  const group = new THREE.Group(), half = length / 2;
  const belt = running(length - 2 * ROLLER, width);
  belt.mesh.position.z = height;
  group.add(belt.mesh);
  // The belt's thickness, its underside, and where it goes round the rollers.
  block(group, [length - 2 * ROLLER, width, 2 * ROLLER], PAINT.rubber(), 0, 0, height - 2 * ROLLER - 0.001);
  for (const x of [-half + ROLLER, half - ROLLER]) bar(group, ROLLER, PAINT.rubber(), [x, -width / 2, height - ROLLER - 0.001], [x, width / 2, height - ROLLER - 0.001], 28);
  for (const side of [-1, 1]) {
    const y = side * (width / 2 + SIDE / 2);
    block(group, [length, SIDE, 0.12], PAINT.alu(), 0, y, height - 0.12);
    block(group, [length - 0.02, SIDE * 0.3, 0.02], PAINT.trim(), 0, y + side * SIDE * 0.36, height - 0.07);
    for (const x of [-half + ROLLER, half - ROLLER]) bar(group, 0.028, PAINT.trim(), [x, y, height - ROLLER], [x, y + side * 0.03, height - ROLLER]);
  }
  // The motor hangs under the end it pulls from.
  if (height > 0.4) {
    block(group, [0.2, 0.16, 0.14], PAINT.trim(), half - 0.42, 0, height - 0.28);
    bar(group, 0.055, PAINT.blue(), [half - 0.42, -0.08, height - 0.21], [half - 0.42, -Math.min(0.3, width / 2), height - 0.21]);
  }
  legs(group, legsOf(length), width, height - 0.12);
  return { group: merged(group), pose: (m) => belt.ran(m.ran) };
};
