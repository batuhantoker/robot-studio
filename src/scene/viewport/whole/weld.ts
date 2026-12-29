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
const turn = new THREE.Matrix3();

/** All its numbers in a row, however they are kept. */
const numbersOf = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute): ArrayLike<number> =>
  ('isInterleavedBufferAttribute' in a || a.normalized || a.itemSize !== 3 ? Array.from({ length: a.count }, (_, i) => [a.getX(i), a.getY(i), a.getZ(i)]).flat() : a.array);

/** A shape as it is after `by`. */
export function weld({ index: its, attributes: { position, normal } }: THREE.BufferGeometry, by: THREE.Matrix4): Welded {
  const corners = position.count, place = new Float32Array(3 * corners), bits = new Int32Array(place.buffer), way = new Int16Array(3 * corners), is = new Uint32Array(corners);
  const table = new Int32Array(2 ** Math.ceil(Math.log2(2 * corners + 1))).fill(-1), last = table.length - 1;
  const alike = (a: number, b: number) => bits[a] === bits[b] && bits[a + 1] === bits[b + 1] && bits[a + 2] === bits[b + 2] && way[a] === way[b] && way[a + 1] === way[b + 1] && way[a + 2] === way[b + 2];
  const p = numbersOf(position), n = numbersOf(normal), m = by.elements, t = turn.getNormalMatrix(by).elements;
  let kept = 0;
  for (let i = 0; i < corners; i++) {
    const k = 3 * kept, x = p[3 * i], y = p[3 * i + 1], z = p[3 * i + 2], u = n[3 * i], v = n[3 * i + 1], w = n[3 * i + 2];
    // Written behind those kept so far, where it stays if none of them is like it. A zero has a sign, which must not count.
    place[k] = m[0] * x + m[4] * y + m[8] * z + m[12] + 0;
    place[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13] + 0;
    place[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14] + 0;
    const a = t[0] * u + t[3] * v + t[6] * w, b = t[1] * u + t[4] * v + t[7] * w, c = t[2] * u + t[5] * v + t[8] * w, scale = UNIT / (Math.sqrt(a * a + b * b + c * c) || 1);
    way[k] = Math.round(a * scale);
    way[k + 1] = Math.round(b * scale);
    way[k + 2] = Math.round(c * scale);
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
  for (const { part, corners } of runs) for (const end = i + 4 * corners; i < end; i += 4) {
    parts[i] = part;
    wholly[i] = 255;
  }
  return shape.setAttribute('skinIndex', new THREE.BufferAttribute(parts, 4)).setAttribute('skinWeight', new THREE.BufferAttribute(wholly, 4, true));
}

/** Shapes as one, each going with its part. */
export function together(shapes: readonly { part: number; of: Welded }[]): THREE.BufferGeometry {
  const corners = shapes.reduce((n, { of }) => n + of.place.length / 3, 0), place = new Float32Array(3 * corners), way = new Int16Array(4 * corners);
  const index = new (corners > 65535 ? Uint32Array : Uint16Array)(shapes.reduce((n, { of }) => n + of.index.length, 0));
  let c = 0, s = 0;
  for (const { of } of shapes) {
    const { place: at, way: faces, index: its } = of;
    place.set(at, 3 * c);
    for (let i = 0; i < its.length; i++) index[s++] = c + its[i];
    for (let i = 0; i < faces.length; i += 3, c++) {
      way[4 * c] = faces[i];
      way[4 * c + 1] = faces[i + 1];
      way[4 * c + 2] = faces[i + 2];
    }
  }
  const shape = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(index, 1)).setAttribute('position', new THREE.BufferAttribute(place, 3));
  return numbered(shape.setAttribute('normal', new THREE.BufferAttribute(way, 4, true)), shapes.map(({ part, of }) => ({ part, corners: of.place.length / 3 })));
}
