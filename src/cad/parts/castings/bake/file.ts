/** Baked castings as a file: positions to 16 bits of their own box, normals folded onto a square, triangles by the numbers of their corners. */
import type { Surface } from '../net';
import type { Ball } from '../spheres';
import { fromColumns, toColumns } from './columns';

export interface BakedCasting {
  body: Surface;
  panels: Surface[];
  inside: Surface;
  backs: Surface[];
  balls: Ball[];
}

/** By body: the chain link's index, or -1 for the base. */
export type Bake = Map<number, BakedCasting>;

const MAGIC = 0x324b4142;

interface SurfaceMeta {
  vertices: number;
  triangles: number;
  min: number[];
  range: number[];
}

function packSurface(s: Surface, chunks: Uint8Array[]): SurfaceMeta {
  const vertices = s.position.length / 3;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < s.position.length; i++) {
    min[i % 3] = Math.min(min[i % 3], s.position[i]);
    max[i % 3] = Math.max(max[i % 3], s.position[i]);
  }
  const range = max.map((v, i) => (vertices ? Math.max(v - min[i], 1e-9) : 1));
  const at = new Uint16Array(s.position.length);
  for (let i = 0; i < s.position.length; i++) at[i] = Math.round(((s.position[i] - min[i % 3]) / range[i % 3]) * 65535);
  const facing = new Int16Array(vertices * 2);
  for (let i = 0; i < vertices; i++) {
    const [x, y, z] = [s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2]];
    const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
    let [u, v] = [x / l, y / l];
    // Octahedral: the lower half folds over onto the upper.
    if (z < 0) [u, v] = [(1 - Math.abs(v)) * Math.sign(u || 1), (1 - Math.abs(u)) * Math.sign(v || 1)];
    facing[i * 2] = Math.round(u * 32767);
    facing[i * 2 + 1] = Math.round(v * 32767);
  }
  chunks.push(toColumns(at, 3, 2), toColumns(facing, 2, 2), toColumns(s.index, 3, 3));
  return { vertices, triangles: s.index.length / 3, min: vertices ? min : [0, 0, 0], range };
}

function unpackSurface(m: SurfaceMeta, take: (bytes: number) => Uint8Array): Surface {
  const at = fromColumns(take(m.vertices * 6), new Uint16Array(m.vertices * 3), 3, 2);
  const facing = fromColumns(take(m.vertices * 4), new Int16Array(m.vertices * 2), 2, 2);
  const index = fromColumns(take(m.triangles * 9), new Uint32Array(m.triangles * 3), 3, 3);
  const position = new Float32Array(m.vertices * 3), normal = new Float32Array(m.vertices * 3);
  for (let i = 0; i < position.length; i++) position[i] = m.min[i % 3] + (at[i] / 65535) * m.range[i % 3];
  for (let i = 0; i < m.vertices; i++) {
    let [u, v] = [facing[i * 2] / 32767, facing[i * 2 + 1] / 32767];
    const z = 1 - Math.abs(u) - Math.abs(v);
    if (z < 0) [u, v] = [(1 - Math.abs(v)) * Math.sign(u || 1), (1 - Math.abs(u)) * Math.sign(v || 1)];
    const l = Math.hypot(u, v, z) || 1;
    normal[i * 3] = u / l;
    normal[i * 3 + 1] = v / l;
    normal[i * 3 + 2] = z / l;
  }
  return { position, normal, index };
}

export function encodeBake(bake: Bake): Uint8Array {
  const chunks: Uint8Array[] = [];
  const pack = (s: Surface) => packSurface(s, chunks);
  const meta = [...bake].sort(([a], [b]) => a - b).map(([k, b]) => ({ k, body: pack(b.body), panels: b.panels.map(pack), inside: pack(b.inside), backs: b.backs.map(pack), balls: b.balls }));
  const text = new TextEncoder().encode(JSON.stringify(meta));
  const size = 8 + text.length + chunks.reduce((n, c) => n + c.length, 0);
  const out = new Uint8Array(size);
  const head = new DataView(out.buffer);
  head.setUint32(0, MAGIC, true);
  head.setUint32(4, text.length, true);
  out.set(text, 8);
  let at = 8 + text.length;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

/** Null for anything that is not a bake: a host may answer a missing file with a page of its own. */
export function decodeBake(data: ArrayBuffer): Bake | null {
  if (data.byteLength < 8) return null;
  const head = new DataView(data);
  if (head.getUint32(0, true) !== MAGIC) return null;
  const length = head.getUint32(4, true);
  type Packed = { k: number; body: SurfaceMeta; panels: SurfaceMeta[]; inside: SurfaceMeta; backs: SurfaceMeta[]; balls: Ball[] };
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 8, length))) as Packed[];
  let at = 8 + length;
  const take = (bytes: number) => new Uint8Array(data, at, (at += bytes, bytes));
  const unpack = (m: SurfaceMeta) => unpackSurface(m, take);
  return new Map(meta.map((c) => [c.k, { body: unpack(c.body), panels: c.panels.map(unpack), inside: unpack(c.inside), backs: c.backs.map(unpack), balls: c.balls }]));
}
