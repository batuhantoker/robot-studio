/** What carries a roof: rafters with haunches in a shed, lattice arches in a hangar, the same at every frame of the hall. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type HallSet, framesOf, postsOf, rise } from '../../../../../core/site/building/parts/shell';
import { bar, block, merged, profile } from '../../../shapes';
import { steelSkin } from '../made-of/skins';
import { girder } from '../made-of/steel';

/** How high the purlins on them are (m). */
export const PURLIN = 0.16;

const postDeep = (set: HallSet): number => postsOf(set).find((p) => p.side === 'left')!.deep;

/** How far they reach down from the sheet of the roof, but for their haunches. */
export const deepOf = (set: HallSet): number => PURLIN + (set.type === 'hangar' ? Math.min(Math.max(set.width / 22, 0.45), 1.5) : postDeep(set) * 0.95);

function rafters(g: THREE.Group, set: HallSet): void {
  const deep = deepOf(set) - PURLIN, steel = steelSkin(set.type), start = set.width / 2 - postDeep(set), long = set.width * 0.1, more = deep * 0.9;
  const under = (y: number) => set.height + rise(set, y) - PURLIN;
  for (const s of [-1, 1]) {
    girder(g, steel, [0, s * start, under(start) - deep / 2], [0, -s * deep * 0.06, under(0) - deep / 2 + deep * 0.006], deep, 0.18, [0, 0, 1]);
    const a: Vec3 = [0, s * start, under(start) - deep - more], b: Vec3 = [0, s * (start - long), under(start - long) - deep];
    bar(g, 0.012, steel, a, b, 4).scale.set(7, 1, 1);
    const web = profile(g, [[a[1], a[2]], [b[1], b[2]], [s * start, under(start) - deep]].map(([y, z]) => [y, z] as const), 0.01, steel);
    web.rotation.z = Math.PI / 2;
    web.position.set(-web.position.y, 0, 0);
  }
  block(g, [0.2, 0.03, deep + 0.05], steel, 0, 0, under(0) - deep - 0.05);
}

function arch(g: THREE.Group, set: HallSet): void {
  const deep = deepOf(set) - PURLIN, steel = steelSkin(set.type), half = set.width / 2, high = set.width * 0.18, r = (half * half + high * high) / (2 * high);
  const n = 2 * Math.max(3, Math.round(set.width / 3)), point = (i: number, down: number): Vec3 => {
    const y = -half + 0.12 + ((set.width - 0.24) * i) / n, lean = Math.asin(y / r);
    return [0, y - down * Math.sin(lean), set.height + rise(set, y) - PURLIN - 0.05 - down * Math.cos(lean)];
  };
  for (let i = 0; i < n; i++) {
    for (const down of [0, deep]) bar(g, 0.05, steel, point(i, down), point(i + 1, down), 8);
    bar(g, 0.03, steel, point(i, i % 2 ? deep : 0), point(i + 1, i % 2 ? 0 : deep), 6);
  }
  for (let i = 0; i <= n; i++) bar(g, 0.026, steel, point(i, 0), point(i, deep), 6);
  // The lower chord goes on until it meets the posts.
  for (const [i, j] of [[0, 1], [n, n - 1]]) {
    const [a, b] = [point(i, deep), point(j, deep)], more = Math.max(0, (half - postDeep(set) + 0.05 - Math.abs(a[1])) / Math.abs(a[1] - b[1]));
    bar(g, 0.05, steel, a, [0, a[1] + (a[1] - b[1]) * more, a[2] + (a[2] - b[2]) * more], 8);
  }
}

export function drawFrames(set: HallSet): THREE.Object3D {
  const one = new THREE.Group(), xs = framesOf(set);
  (set.type === 'hangar' ? arch : rafters)(one, set);
  const [mesh] = merged(one).children as THREE.Mesh[], all = new THREE.InstancedMesh(mesh.geometry, mesh.material, xs.length);
  xs.forEach((x, i) => all.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, 0)));
  all.receiveShadow = true;
  return all;
}
