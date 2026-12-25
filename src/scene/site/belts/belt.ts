/** Draws a belt conveyor, and the parts the other conveyors are built of as well: running belts, frames, legs and drives. */
import * as THREE from 'three';
import { type BeltMemory, DRIVE, SIDE, legsOf } from '../../../core/site/belts/belt';
import { upon } from '../../../core/site/frames';
import type { Pose } from '../../../core/site/types';
import type { Draw, Drawing } from '../drawing';
import { PAINT, picture } from '../paints';
import { bar, block, drum, merged, moving } from '../shapes';
import { type Point, loop, mirrored, oblong, sweep, swept } from './parts/sweep';

/** Of the drums a belt turns round at its ends (m). */
export const ROLLER = 0.045;
/** The frame's upper edge is this far below what it carries, so that nothing rubs on it (m). */
const LOWER = 0.005;
/** How much belt one repeat of its picture covers (m). */
const TILE = 0.5;

/** Dark rubber with fine ribs across, and a seam by which its travel can be seen. */
const weave = () => picture('belt', 512, 512, (g) => {
  g.fillStyle = '#2a2d31';
  g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 8) {
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(x, 0, 3, 512);
    g.fillStyle = 'rgba(255,255,255,0.035)';
    g.fillRect(x + 3, 0, 2, 512);
  }
  g.fillStyle = 'rgba(255,255,255,0.13)';
  g.fillRect(4, 0, 4, 512);
});

/** The two ends of something straight, as a way: it lies on `z`. */
export const between = (from: number, to: number, z: number): Pose[] => [upon(z, from), upon(z, to)];

/** A belt that runs along a way and round the drums at its ends, its picture going with it. */
export function runningOn(way: readonly Pose[], width: number): { mesh: THREE.Mesh; ran(m: number): void } {
  const map = weave().clone();
  map.repeat.set(1 / TILE, 1 / TILE);
  const mesh = moving(new THREE.Mesh(sweep(loop(way, ROLLER), oblong(-width / 2, -0.004, width / 2, 0)), new THREE.MeshStandardMaterial({ map, roughness: 0.88 })));
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, ran: (m) => (map.offset.x = -((m / TILE) % 1)) };
}

/** A straight one whose flat part is `length` long, its middle where the mesh stands. */
export const running = (length: number, width: number): ReturnType<typeof runningOn> => runningOn(between(-length / 2, length / 2, 0), width);

/** The outside of a frame, to the left of the way: an upper and a lower flange, and a groove between them. */
const FLANGES: Point[] = [[0, -0.12], [SIDE, -0.12], [SIDE, -0.086], [SIDE - 0.007, -0.082], [SIDE - 0.007, -0.047], [SIDE, -0.043], [SIDE, -LOWER - 0.003], [SIDE - 0.003, -LOWER], [0, -LOWER]];

/** The plate a belt slides on. */
export const bed = (parent: THREE.Object3D, way: readonly Pose[], width: number): THREE.Mesh => swept(parent, way, oblong(-width / 2, -0.03, width / 2, -0.007), PAINT.rubber());

/** The frame on both sides of a way, with a dark strip in its groove. */
export function sides(parent: THREE.Object3D, way: readonly Pose[], width: number, m: THREE.Material = PAINT.alu()): void {
  const strip = oblong(SIDE - 0.01, -0.076, SIDE - 0.004, -0.053);
  for (const [section, paint] of [[FLANGES, m], [strip, PAINT.trim()]] as const) {
    const left = section.map(([a, b]): Point => [a + width / 2, b]);
    swept(parent, way, left, paint);
    swept(parent, way, mirrored(left), paint);
  }
}

/** The plates that hold the drum at an end of the frame, with the bolt it is drawn tight by. */
export function bearings(parent: THREE.Object3D, x: number, width: number, z: number): void {
  for (const side of [-1, 1]) {
    const y = side * (width / 2 + SIDE);
    block(parent, [2 * ROLLER, 0.006, 0.07], PAINT.alu(), x, y + side * 0.001, z - 0.1);
    bar(parent, 0.012, PAINT.trim(), [x, y, z - 0.065], [x, y + side * 0.012, z - 0.065], 6);
  }
}

/** The eye that stops a conveyor when something stands at its end, and the mirror it looks at; goods hang out over it where it is narrow. */
export function eye(parent: THREE.Object3D, x: number, width: number, z: number): void {
  const y = width / 2 + SIDE - 0.012;
  if (width < 0.4) return;
  for (const side of [-1, 1]) block(parent, [0.03, 0.004, 0.09], PAINT.steel(), x, side * (y + 0.014), z - 0.045);
  block(parent, [0.02, 0.022, 0.034], PAINT.plastic(), x, -y, z + 0.008);
  block(parent, [0.01, 0.002, 0.01], PAINT.red(), x, -y + 0.0115, z + 0.026);
  block(parent, [0.024, 0.006, 0.034], PAINT.plastic(), x, y + 0.008, z + 0.008);
  block(parent, [0.02, 0.001, 0.03], PAINT.alu(), x, y + 0.0045, z + 0.01);
}

/** Legs in pairs with a brace between them, bolted to the frame above and to the floor. */
export function legs(parent: THREE.Object3D, xs: readonly number[], width: number, height: number): void {
  for (const x of xs) {
    for (const side of [-1, 1]) {
      const y = side * (width / 2 + SIDE / 2);
      for (const i of [-1, 1]) block(parent, [0.02, 0.036, height - 0.06], PAINT.alu(), x + i * 0.015, y, 0.06);
      block(parent, [0.012, 0.022, height - 0.06], PAINT.trim(), x, y, 0.06);
      drum(parent, 0.008, 0.06, PAINT.steel(), x, y, 0.01, 0.008, 10);
      drum(parent, 0.036, 0.012, PAINT.plastic(), x, y, 0, 0.03, 20);
      block(parent, [0.1, 0.005, 0.07], PAINT.alu(), x, y + side * (SIDE / 2 + 0.001), height - 0.035);
      for (const [i, z] of [[-1, 0.022], [1, 0.022], [0, -0.022]]) bar(parent, 0.006, PAINT.trim(), [x + i * 0.036, y, height + z], [x + i * 0.036, y + side * (SIDE / 2 + 0.008), height + z], 6);
    }
    block(parent, [0.025, width, 0.04], PAINT.alu(), x, 0, Math.min(height * 0.35, 0.3));
    block(parent, [0.03, width, 0.03], PAINT.alu(), x, 0, height - 0.031);
  }
}

/** The drive below a belt that lies at `z`, `clear` over the floor: a box the belt runs through, and the motor on its side. */
export function drive(parent: THREE.Object3D, x: number, width: number, z: number, clear = z): void {
  const top = z - 0.12, deep = Math.min(DRIVE.deep, clear - 0.2), half = DRIVE.long / 2, r = Math.min(0.055, deep * 0.36), y = Math.min(0.12, width * 0.2);
  if (deep < 0.05) return;
  block(parent, [DRIVE.long, width - 2 * y, deep], PAINT.frame(), x, y, top - deep);
  const from = -(width / 2 - 2 * y), mid = top - deep * 0.52, end = from - 2 * y + 0.02;
  bar(parent, r, PAINT.steel(), [x, from, mid], [x, end + 0.05, mid], 28);
  for (let i = 0; i < 5; i++) bar(parent, r + 0.006, PAINT.steel(), [x, from - 0.012 - i * 0.016, mid], [x, from - 0.018 - i * 0.016, mid], 28);
  // The cover over its fan, and the box its cable goes into.
  bar(parent, r + 0.008, PAINT.trim(), [x, end + 0.052, mid], [x, end + 0.006, mid], 28);
  bar(parent, r - 0.006, PAINT.plastic(), [x, end + 0.006, mid], [x, end + 0.004, mid], 28);
  block(parent, [half * 0.6, 0.06, 0.03], PAINT.trim(), x, from - 0.05, mid + r);
}

export const drawBelt: Draw<{ length: number; width: number; height: number; hold: boolean }, BeltMemory> = ({ set: { length, width, height, hold } }): Drawing<BeltMemory> => {
  const group = new THREE.Group(), half = length / 2, belt = running(length - 2 * ROLLER, width);
  belt.mesh.position.z = height;
  group.add(belt.mesh);
  sides(group, between(-half, half, height), width);
  bed(group, between(-half + ROLLER, half - ROLLER, height), width);
  for (const x of [-half + ROLLER, half - ROLLER]) bearings(group, x, width, height);
  drive(group, Math.max(0, half - DRIVE.from), width, height);
  legs(group, legsOf(length), width, height - 0.12);
  if (hold) eye(group, half - 0.02, width, height);
  return { group: merged(group), pose: (m) => belt.ran(m.ran) };
};
