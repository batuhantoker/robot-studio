/** Triangles of many meshes joined into one surface, in one frame. */

export interface MeshData {
  /** xyz after xyz. */
  vertices: ArrayLike<number>;
  /** Three vertices per triangle; without it, each three in a row are one. */
  faces?: ArrayLike<number>;
}

/** A mesh and where it is drawn: a 4x4 matrix, column by column, for each copy of it. */
export interface PlacedMesh {
  mesh: MeshData;
  places: ArrayLike<number>[];
}

export interface Surface {
  points: Float32Array;
  faces: Uint32Array;
}

/** Points in the same cube of this size (m) become one: CAD often has a corner once for every triangle that meets there. */
const SAME = 0.00025;

/** Numbers points as they come; one in a known cube gets the number of the first there. An open-addressing table, as a Map takes ten times as long. */
function numbering(most: number) {
  const points = new Float32Array(3 * most), cubes = new Int32Array(3 * most), table = new Int32Array(2 ** Math.ceil(Math.log2(2 * most + 1)));
  let count = 0;
  const add = (x: number, y: number, z: number): number => {
    const i = Math.floor(x / SAME), j = Math.floor(y / SAME), k = Math.floor(z / SAME), last = table.length - 1;
    let at = (Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & last;
    for (; table[at]; at = (at + 1) & last) {
      const known = 3 * table[at] - 3;
      if (cubes[known] === i && cubes[known + 1] === j && cubes[known + 2] === k) return table[at] - 1;
    }
    const fresh = 3 * count;
    points[fresh] = x;
    points[fresh + 1] = y;
    points[fresh + 2] = z;
    cubes[fresh] = i;
    cubes[fresh + 1] = j;
    cubes[fresh + 2] = k;
    table[at] = ++count;
    return count - 1;
  };
  return { add, points: () => points.slice(0, 3 * count) };
}

const vertexCount = ({ vertices }: MeshData) => vertices.length / 3;
const cornerCount = (m: MeshData) => m.faces?.length ?? vertexCount(m);

export function join(parts: PlacedMesh[]): Surface {
  const sum = (size: (m: MeshData) => number) => parts.reduce((n, p) => n + p.places.length * size(p.mesh), 0);
  const known = numbering(sum(vertexCount)), faces = new Uint32Array(sum(cornerCount));
  let n = 0;
  for (const { mesh, places } of parts) for (const m of places) {
    const { vertices: v, faces: f } = mesh, ids = new Uint32Array(vertexCount(mesh)), end = cornerCount(mesh);
    for (let i = 0; i < ids.length; i++) {
      const x = v[3 * i], y = v[3 * i + 1], z = v[3 * i + 2];
      ids[i] = known.add(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]);
    }
    for (let t = 0; t < end; t += 3) {
      const a = ids[f ? f[t] : t], b = ids[f ? f[t + 1] : t + 1], c = ids[f ? f[t + 2] : t + 2];
      if (a === b && b === c) continue;
      faces[n++] = a;
      faces[n++] = b;
      faces[n++] = c;
    }
  }
  return { points: known.points(), faces: faces.slice(0, n) };
}
