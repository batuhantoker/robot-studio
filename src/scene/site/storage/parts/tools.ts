/** Draws what a workbench can have: a panel with tools on it, a jointed lamp and a vice. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../core/math/linear/vec';
import { type BenchSet, LAMP, PANEL, VICE, moreOf } from '../../../../core/site/storage/bench';
import { PAINT, once } from '../../paints';
import { bar, block, drum, profile } from '../../shapes';
import { holed } from './holes';

const placeOf = (set: BenchSet, part: string, i = 0): Vec3 => moreOf(set).filter((m) => m.part === part)[i].at;

/** An outline in (y, z) as a plate that looks along x, with a round hole in it where there is one. */
function cut(parent: THREE.Object3D, outline: readonly (readonly [number, number])[], thick: number, m: THREE.Material, [x, y, z]: Vec3, hole = 0): void {
  const shape = new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v)));
  if (hole) shape.holes.push(new THREE.Path().absarc(0, 0, hole, 0, 2 * Math.PI));
  const turn = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));
  const o = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 6 }).applyMatrix4(turn), m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
}

const round = (r: number, from = 0, to = 2 * Math.PI): [number, number][] => Array.from({ length: 19 }, (_, i) => from + ((to - from) * i) / 18).map((a) => [r * Math.sin(a), r * Math.cos(a)]);

/** A spanner that hangs by its ring, its jaw down. */
function spanner(parent: THREE.Object3D, x: number, y: number, z: number, long: number): void {
  const r = long * 0.085, w = long * 0.036, m = PAINT.alu(), low = z - long + 2 * r, open = 0.6;
  cut(parent, round(r * 0.85), 0.006, m, [x, y, z], r * 0.5);
  cut(parent, [[-w, low - z], [w, low - z], [w * 0.8, -r * 0.6], [-w * 0.8, -r * 0.6]], 0.005, m, [x, y, z]);
  cut(parent, round(r, Math.PI + open + 0.26, 3 * Math.PI - open + 0.26).concat([[-0.42 * r, 0.02 * r], [0.24 * r, -0.16 * r]]), 0.007, m, [x, y, low]);
}

function screwdriver(parent: THREE.Object3D, x: number, y: number, z: number, long: number): void {
  drum(parent, 0.014, 0.1, PAINT.red(), x, y, z - 0.1, 0.011, 10);
  drum(parent, 0.0035, long - 0.1, PAINT.steel(), x, y, z - long, 0.0035, 8);
}

function hammer(parent: THREE.Object3D, x: number, y: number, z: number): void {
  drum(parent, 0.013, 0.27, PAINT.wood(), x, y, z - 0.28, 0.01, 10);
  block(parent, [0.026, 0.1, 0.028], PAINT.trim(), x, y, z - 0.02);
}

/** Tools hang in its middle, by size; the rest stays free. */
export function drawPanel(group: THREE.Group, set: BenchSet): void {
  const [x, , z] = placeOf(set, 'panel'), { length } = set, { deep, high } = PANEL, low = 0.12, face = x + deep / 2 - 0.004, y0 = -length / 2 + 0.16, room = Math.min(length - 0.3, 1.25);
  for (const s of [-1, 1]) block(group, [deep - 0.004, 0.03, high], PAINT.frame(), x, s * (length / 2 - 0.015), z);
  holed(group, [0.012, length - 0.06, high - low], 'squares', '#d3d7db', x + 0.004, 0, z + low);
  for (const up of [low, high - 0.012]) block(group, [deep - 0.006, length - 0.06, 0.012], PAINT.frame(), x, 0, z + up);
  const at = (share: number) => y0 + share * room, line = z + high - 0.12, hung = face + 0.012;
  [0.3, 0.26, 0.22, 0.19, 0.16].forEach((long, i) => spanner(group, hung, at(0.02 + i * 0.085), line, long));
  if (length < 0.9) return;
  [0.24, 0.22, 0.19].forEach((long, i) => screwdriver(group, hung + 0.008, at(0.5 + i * 0.075), line, long));
  hammer(group, hung + 0.008, at(0.82), line);
}

/** What shines: it is seen as lit, and lights nothing. */
const glow = () => once('bench lamp', () => new THREE.MeshStandardMaterial({ color: '#fff6e2', emissive: '#ffe9bf', emissiveIntensity: 1.1, roughness: 0.6 }));

export function drawLamp(group: THREE.Group, set: BenchSet): void {
  const [x, y, z] = placeOf(set, 'lamp'), [hx, hy, hz] = placeOf(set, 'lamp', 1), elbow: Vec3 = [x - 0.01, y, z + LAMP.high - 0.02], arm = PAINT.trim();
  block(group, [0.055, 0.045, 0.03], arm, x, y, z);
  drum(group, 0.014, 0.05, PAINT.steel(), x, y, z + 0.03, 0.012, 12);
  for (const s of [-1, 1]) {
    bar(group, 0.006, arm, [x, y + s * 0.014, z + 0.06], [elbow[0], elbow[1] + s * 0.014, elbow[2]], 8);
    bar(group, 0.005, arm, [elbow[0], elbow[1] + s * 0.012, elbow[2]], [hx, hy + s * 0.012, hz + LAMP.shade + 0.03], 8);
  }
  bar(group, 0.013, PAINT.steel(), [elbow[0], y - 0.024, elbow[2]], [elbow[0], y + 0.024, elbow[2]], 12);
  drum(group, 0.03, 0.05, arm, hx, hy, hz + LAMP.shade - 0.04, 0.02, 16);
  drum(group, LAMP.head / 2, LAMP.shade - 0.04, PAINT.panel(), hx, hy, hz, 0.032, 28);
  drum(group, LAMP.head / 2 - 0.012, 0.004, glow(), hx, hy, hz - 0.002, LAMP.head / 2 - 0.012, 24);
}

/** Its fixed jaw is over the edge of the top, so that long things can stand in it. */
export function drawVice(group: THREE.Group, set: BenchSet): void {
  const [x, y, z] = placeOf(set, 'vice'), [long, wide, high] = VICE.size, front = x + long / 2, blue = PAINT.blue(), steel = PAINT.steel();
  const jaw = front - 0.09;
  drum(group, 0.066, 0.03, blue, jaw - 0.12, y, z, 0.06, 24);
  for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) drum(group, 0.008, 0.012, steel, jaw - 0.12 + i * 0.038, y + j * 0.038, z + 0.028, 0.008, 6);
  profile(group, [[jaw - 0.2, 0.03], [jaw - 0.02, 0.03], [jaw - 0.02, 0.08], [jaw - 0.02, high - 0.03], [jaw - 0.05, high - 0.03], [jaw - 0.075, 0.12], [jaw - 0.2, 0.09]], 0.085, blue).position.set(0, y + 0.0425, z);
  block(group, [0.032, wide, 0.05], blue, jaw - 0.036, y, z + high - 0.052);
  block(group, [0.09, 0.05, 0.05], blue, jaw + 0.012, y, z + 0.045);
  profile(group, [[jaw + 0.013, 0.045], [jaw + 0.056, 0.045], [jaw + 0.056, 0.09], [jaw + 0.043, 0.13], [jaw + 0.043, high - 0.012], [jaw + 0.034, high - 0.002], [jaw + 0.013, high - 0.002]], wide - 0.06, blue).position.set(0, y + (wide - 0.06) / 2, z);
  block(group, [0.03, wide, 0.05], blue, jaw + 0.028, y, z + high - 0.052);
  for (const dx of [-0.017, 0.01]) block(group, [0.007, wide - 0.004, 0.034], steel, jaw + dx, y, z + high - 0.03);
  bar(group, 0.012, steel, [jaw + 0.05, y, z + 0.07], [front - 0.012, y, z + 0.07], 14);
  bar(group, 0.0055, steel, [front - 0.022, y - 0.075, z + 0.02], [front - 0.022, y + 0.075, z + 0.12], 10);
  for (const s of [-1, 1]) drum(group, 0.009, 0.014, steel, front - 0.022, y + s * 0.075, z + 0.063 + s * 0.05, 0.009, 10);
}
