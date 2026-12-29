/** The edges of a shape where it is creased or ends, as line segments: those three's EdgesGeometry finds, in a fraction of the time. */
import * as THREE from 'three';
import { cornersOf, slotsFor, spotsOf } from '../../cad/common/spots';

/** Corners in the same cell of this grid are one (cells per m). */
const GRID = 1e4;

/** Edges between two faces that turn by more than `angle` (degrees), and those of one face alone. */
export function creasedEdges({ index, attributes }: THREE.BufferGeometry, angle: number): THREE.BufferGeometry {
  const at = cornersOf(attributes.position), n = index?.count ?? at.length / 3, spots = spotsOf(at, GRID), least = Math.cos(THREE.MathUtils.degToRad(angle));
  const mask = slotsFor(n) - 1, slots = new Int32Array(mask + 1), ends = new Int32Array(2 * n), corners = new Int32Array(2 * n), normals = new Float64Array(3 * n), alone = new Uint8Array(n), found: number[] = [];
  let edges = 0;
  /** The slot of the edge from one spot to another, a free one where there is none yet. */
  const slotOf = (a: number, b: number): number => {
    let s = (Math.imul(a, 73856093) ^ Math.imul(b, 19349663)) & mask;
    while (slots[s] && (ends[2 * slots[s] - 2] !== a || ends[2 * slots[s] - 1] !== b)) s = (s + 1) & mask;
    return s;
  };
  const face = [0, 0, 0];
  for (let i = 0; i < n; i += 3) {
    for (let k = 0; k < 3; k++) face[k] = index ? index.getX(i + k) : i + k;
    const [a, b, c] = face, [sa, sb, sc] = [spots[a], spots[b], spots[c]];
    if (sa === sb || sb === sc || sc === sa) continue;
    const ux = at[3 * c] - at[3 * b], uy = at[3 * c + 1] - at[3 * b + 1], uz = at[3 * c + 2] - at[3 * b + 2], vx = at[3 * a] - at[3 * b], vy = at[3 * a + 1] - at[3 * b + 1], vz = at[3 * a + 2] - at[3 * b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, size = Math.sqrt(x * x + y * y + z * z) || 1;
    for (let k = 0; k < 3; k++) {
      const from = face[k], to = face[(k + 1) % 3], back = slots[slotOf(spots[to], spots[from])] - 1;
      if (back >= 0 && alone[back]) {
        alone[back] = 0;
        if ((x * normals[3 * back] + y * normals[3 * back + 1] + z * normals[3 * back + 2]) / size <= least) found.push(from, to);
        continue;
      }
      const s = slotOf(spots[from], spots[to]);
      if (slots[s]) continue;
      [ends[2 * edges], ends[2 * edges + 1], corners[2 * edges], corners[2 * edges + 1]] = [spots[from], spots[to], from, to];
      [normals[3 * edges], normals[3 * edges + 1], normals[3 * edges + 2]] = [x / size, y / size, z / size];
      alone[edges] = 1;
      slots[s] = ++edges;
    }
  }
  for (let e = 0; e < edges; e++) if (alone[e]) found.push(corners[2 * e], corners[2 * e + 1]);
  const lines = new Float32Array(3 * found.length);
  found.forEach((v, i) => { for (let k = 0; k < 3; k++) lines[3 * i + k] = at[3 * v + k]; });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(lines, 3));
}
