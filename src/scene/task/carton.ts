/** A shipping carton: kraft board with its flaps closed under a strip of tape, and a label and arrows on its sides. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { block } from '../../cad/parts/shapes/blocks';
import type { Vec3 } from '../../core/math/linear/vec';
import { matte } from './paint';

/** Prints and tape lie this far off the board (of its height), so they never flicker against it. */
const OFF = 0.004;

/** Bars of a barcode, by width, with a gap between each. */
const BARS = [2, 1, 1, 3, 1, 2, 1, 1, 2, 3, 1, 1, 2, 1, 3, 1];

/** A flat print on the side facing −y, its middle at (x, z) from the side's middle. */
const print = (w: number, h: number, x: number, z: number, y: number) => new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2).translate(x, y, z);

function label(u: number, x: number, z: number, y: number): THREE.Mesh[] {
  const ink = [print(0.5 * u, 0.035 * u, x - 0.1 * u, z + 0.17 * u, y - OFF * u), print(0.36 * u, 0.035 * u, x - 0.17 * u, z + 0.09 * u, y - OFF * u)];
  let along = x - 0.35 * u;
  for (const [i, bar] of BARS.entries()) {
    const w = bar * 0.017 * u;
    if (i % 2 === 0) ink.push(print(w, 0.17 * u, along + w / 2, z - 0.11 * u, y - OFF * u));
    along += w + 0.008 * u;
  }
  return [new THREE.Mesh(print(0.84 * u, 0.52 * u, x, z, y), matte('#f2f3f1', 0.7)), new THREE.Mesh(mergeGeometries(ink), matte('#2a2d31', 0.8))];
}

/** Two arrows over a line: this side up. */
function upright(u: number, x: number, z: number, y: number): THREE.Mesh {
  const arrow = new THREE.Shape([[-0.035, -0.12], [0.035, -0.12], [0.035, 0.03], [0.09, 0.03], [0, 0.15], [-0.09, 0.03], [-0.035, 0.03]].map(([a, b]) => new THREE.Vector2(a * u, b * u)));
  const pair = [-0.12, 0.12].map((dx) => new THREE.ShapeGeometry(arrow).rotateX(Math.PI / 2).translate(x + dx * u, y, z));
  return new THREE.Mesh(mergeGeometries([...pair, print(0.42 * u, 0.03 * u, x, z - 0.16 * u, y)]), matte('#6f4f2a', 0.9));
}

export function carton([x, y, z]: Vec3): THREE.Mesh[] {
  const across = y > x, [long, wide] = across ? [y, x] : [x, y];
  const off = OFF * z, u = Math.min(z, 0.5 * long), tape = 0.17 * wide, down = 0.24 * z, face = -wide / 2 - off;
  const strips = [
    new THREE.BoxGeometry(long + 2 * off, tape, off).translate(0, 0, (z + off) / 2),
    ...[-1, 1].map((k) => new THREE.BoxGeometry(off, tape, down).translate(k * (long + off) / 2, 0, (z - down) / 2)),
  ];
  const back = upright(u, -0.3 * long + 0.05 * u, 0.12 * z, face);
  back.geometry.rotateZ(Math.PI);
  const all = [
    new THREE.Mesh(block(long, wide, z, 0.018 * Math.min(long, wide, z)), matte('#c39a68', 0.92)),
    new THREE.Mesh(mergeGeometries(strips), matte('#a67f4c', 0.38)),
    ...label(0.8 * u, 0.2 * long, 0.02 * z, face), upright(0.8 * u, -0.3 * long, 0.02 * z, face), back,
  ];
  if (across) for (const m of all) m.geometry.rotateZ(Math.PI / 2);
  return all;
}
