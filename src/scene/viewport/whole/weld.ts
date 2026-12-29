/** The corners of a shape, each kept once: models come as loose triangles, with three corners to each. */
import * as THREE from 'three';

export interface Welded {
  /** Where each corner is, three numbers to one, and the way it faces, 32767 for 1. */
  place: Float32Array;
  way: Int16Array;
  /** The corners of its triangles. */
  index: Uint32Array;
}

const UNIT = 32767;
const v = new THREE.Vector3(), turn = new THREE.Matrix3();

/** A shape as it is after `by`. */
export function weld({ index: its, attributes: { position, normal } }: THREE.BufferGeometry, by: THREE.Matrix4): Welded {
  const corners = position.count, place = new Float32Array(3 * corners), bits = new Int32Array(place.buffer), way = new Int16Array(3 * corners), is = new Uint32Array(corners);
  const table = new Int32Array(2 ** Math.ceil(Math.log2(2 * corners + 1))).fill(-1), last = table.length - 1;
  const alike = (a: number, b: number) => bits[a] === bits[b] && bits[a + 1] === bits[b + 1] && bits[a + 2] === bits[b + 2] && way[a] === way[b] && way[a + 1] === way[b + 1] && way[a + 2] === way[b + 2];
  turn.getNormalMatrix(by);
  let kept = 0;
  for (let i = 0; i < corners; i++) {
    const k = 3 * kept;
    // Written behind those kept so far, where it stays if none of them is like it. A zero has a sign, which must not count.
    v.fromBufferAttribute(position, i).applyMatrix4(by).addScalar(0).toArray(place, k);
    v.fromBufferAttribute(normal, i).applyMatrix3(turn).normalize();
    [way[k], way[k + 1], way[k + 2]] = [Math.round(v.x * UNIT), Math.round(v.y * UNIT), Math.round(v.z * UNIT)];
    let h = Math.imul(bits[k], 73856093) ^ Math.imul(bits[k + 1], 19349663) ^ Math.imul(bits[k + 2], 83492791) ^ Math.imul(way[k] + 65536 * way[k + 1], 50331653) ^ Math.imul(way[k + 2], 12582917);
    h = (h ^ (h >>> 15)) & last;
    while (table[h] >= 0 && !alike(3 * table[h], k)) h = (h + 1) & last;
    if (table[h] < 0) table[h] = kept++;
    is[i] = table[h];
  }
  const index = new Uint32Array(its?.count ?? corners);
  for (let i = 0; i < index.length; i++) index[i] = is[its ? its.getX(i) : i];
  // Seen in a mirror, a side goes round the other way.
  if (by.determinant() < 0) for (let i = 0; i < index.length; i += 3) [index[i + 1], index[i + 2]] = [index[i + 2], index[i + 1]];
  return { place: place.slice(0, 3 * kept), way: way.slice(0, 3 * kept), index };
}

/** Which part each corner goes with, as the graphics card moves skins: `runs` are how many corners in a row belong to one. */
export function numbered(shape: THREE.BufferGeometry, runs: readonly { part: number; corners: number }[]): THREE.BufferGeometry {
  const all = runs.reduce((n, r) => n + r.corners, 0), many = runs.some((r) => r.part > 255);
  const parts = many ? new Uint16Array(4 * all) : new Uint8Array(4 * all), wholly = new Uint8Array(4 * all);
  let i = 0;
  for (const { part, corners } of runs) for (const end = i + 4 * corners; i < end; i += 4) [parts[i], wholly[i]] = [part, 255];
  return shape.setAttribute('skinIndex', new THREE.BufferAttribute(parts, 4)).setAttribute('skinWeight', new THREE.BufferAttribute(wholly, 4, true));
}

/** Shapes as one, each going with its part. */
export function together(shapes: readonly { part: number; of: Welded }[]): THREE.BufferGeometry {
  const corners = shapes.reduce((n, { of }) => n + of.place.length / 3, 0), place = new Float32Array(3 * corners), way = new Int16Array(4 * corners);
  const index = new (corners > 65535 ? Uint32Array : Uint16Array)(shapes.reduce((n, { of }) => n + of.index.length, 0));
  let c = 0, s = 0;
  for (const { of } of shapes) {
    place.set(of.place, 3 * c);
    for (const i of of.index) index[s++] = c + i;
    for (let i = 0; i < of.way.length; i += 3, c++) [way[4 * c], way[4 * c + 1], way[4 * c + 2]] = [of.way[i], of.way[i + 1], of.way[i + 2]];
  }
  const shape = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)).setAttribute('position', new THREE.BufferAttribute(place, 3));
  return numbered(shape.setAttribute('normal', new THREE.BufferAttribute(way, 4, true)), shapes.map(({ part, of }) => ({ part, corners: of.place.length / 3 })));
}
