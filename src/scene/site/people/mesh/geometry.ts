/** A finished mesh as three.js draws it: one geometry, a group of faces for each material, colours at its corners. */
import * as THREE from 'three';
import type { Sheet, Uv } from './sheet';

/** What each paint looks like: its colour, and the number of the material it belongs to. */
export type Paints<P extends string> = Readonly<Record<P, { color: string; material: number }>>;

export function geometryOf<P extends string>(sheet: Sheet<P>, paints: Paints<P>): THREE.BufferGeometry {
  const normals = sheet.normals(), colors = new Map<P, THREE.Color>();
  const colorOf = (p: P) => {
    if (!colors.has(p)) colors.set(p, new THREE.Color(paints[p].color));
    return colors.get(p)!;
  };
  // A point is one corner for each paint and each place in the picture it has.
  const corners: { point: number; paint: P; uv: Uv }[] = [], of = new Map<number, number[]>();
  const corner = (point: number, paint: P, uv: Uv): number => {
    const known = of.get(point) ?? [];
    if (!known.length) of.set(point, known);
    const same = known.find((i) => corners[i].paint === paint && Math.abs(corners[i].uv[0] - uv[0]) + Math.abs(corners[i].uv[1] - uv[1]) < 1e-6);
    if (same !== undefined) return same;
    known.push(corners.push({ point, paint, uv }) - 1);
    return corners.length - 1;
  };
  const lists: number[][] = [];
  for (const { paint, points, uv } of sheet.faces) {
    const list = (lists[paints[paint].material] ??= []), c = points.map((p, i) => corner(p, paint, uv[i]));
    for (const [i, j, k] of cut(points.map((p) => sheet.at[p]))) list.push(c[i], c[j], c[k]);
  }
  const n = corners.length, geometry = new THREE.BufferGeometry(), color = new THREE.Color();
  const position = new Float32Array(n * 3), normal = new Float32Array(n * 3), tone = new Float32Array(n * 3), map = new Float32Array(n * 2), index = new Uint8Array(n * 4), weight = new Float32Array(n * 4);
  corners.forEach(({ point, paint, uv }, i) => {
    position.set(sheet.at[point], i * 3);
    normal.set(normals[point], i * 3);
    color.copy(colorOf(paint));
    const tint = sheet.tint.get(point);
    if (tint) color.lerp(colorOf(tint[0]), tint[1]);
    color.multiplyScalar(sheet.shade[point]).toArray(tone, i * 3);
    map.set(uv, i * 2);
    const most = [...sheet.follow[point]].sort((a, b) => b[1] - a[1]);
    // Four bones a point; what goes with both sides alike must not lose one of them.
    const follow = most.slice(0, most.length > 4 && most[3][1] - most[4][1] < 1e-6 ? 3 : 4), all = follow.reduce((s, [, w]) => s + w, 0);
    follow.forEach(([b, w], k) => {
      index[i * 4 + k] = b;
      weight[i * 4 + k] = w / all;
    });
  });
  const add = (name: string, a: THREE.TypedArray, size: number) => geometry.setAttribute(name, new THREE.BufferAttribute(a, size));
  add('position', position, 3);
  add('normal', normal, 3);
  add('color', tone, 3);
  add('uv', map, 2);
  add('skinIndex', index, 4);
  add('skinWeight', weight, 4);
  const all: number[] = [];
  lists.forEach((list, material) => {
    geometry.addGroup(all.length, list.length, material);
    for (const i of list) all.push(i);
  });
  return geometry.setIndex(all);
}

/** A face in triangles, a square across its shorter diagonal. */
function cut(p: readonly (readonly [number, number, number])[]): number[][] {
  if (p.length === 3) return [[0, 1, 2]];
  const far = (i: number, j: number) => Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1], p[i][2] - p[j][2]);
  if (p.length === 4) return far(0, 2) <= far(1, 3) ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
  return p.slice(2).map((_, i) => [0, i + 1, i + 2]);
}
