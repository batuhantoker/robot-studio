/** The shape of a mesh cut into zones, so that each can have a coat of its own. */
import * as THREE from 'three';
import type { Vec3 } from '../../../core/math/linear/vec';
import { type Surfaces, surfacesOf } from './surfaces';
import type { Region } from './table';

export interface Zones {
  /** What each region takes, the first of them first; null where that is nothing. */
  pieces: readonly (THREE.BufferGeometry | null)[];
  rest: THREE.BufferGeometry;
}

/** For as long as the shape is there. Nobody may change them: robots that are the same have the same ones. */
const known = new WeakMap<THREE.BufferGeometry, Map<string, Zones>>();

const p = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
const boxOf = ([min, max]: [Vec3, Vec3]) => new THREE.Box3(new THREE.Vector3(...min), new THREE.Vector3(...max));

/** Which triangles a region takes, by number. */
function picker(region: Region, middles: Float64Array, surfaces: () => Surfaces): (t: number) => boolean {
  if ('box' in region) {
    const box = boxOf(region.box);
    return (t) => box.containsPoint(p.fromArray(middles, 3 * t));
  }
  const { of, boxes } = surfaces(), taken = new Set<number>();
  if ('surfaces' in region) {
    const box = boxOf(region.surfaces);
    for (const [id, its] of boxes) if (box.containsBox(its)) taken.add(id);
  } else for (const [x, y, z] of region.through) {
    let best = 0, least = Infinity;
    for (let t = 0; t < of.length; t++) {
      const far = (middles[3 * t] - x) ** 2 + (middles[3 * t + 1] - y) ** 2 + (middles[3 * t + 2] - z) ** 2;
      if (far < least) [best, least] = [t, far];
    }
    taken.add(of[best]);
  }
  return (t) => taken.has(of[t]);
}

/** These triangles as a shape. */
function shapeOf(triangles: readonly number[], { attributes }: THREE.BufferGeometry): THREE.BufferGeometry {
  const shape = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const from = attributes[name].array, to = new Float32Array(9 * triangles.length);
    triangles.forEach((t, i) => { for (let k = 0; k < 9; k++) to[9 * i + k] = from[9 * t + k]; });
    shape.setAttribute(name, new THREE.BufferAttribute(to, 3));
  }
  return shape;
}

function cut(shape: THREE.BufferGeometry, matrix: THREE.Matrix4, regions: readonly Region[]): Zones {
  const loose = shape.index ? shape.toNonIndexed() : shape, at = loose.attributes.position.array, middles = new Float64Array(at.length / 3), own: number[][] = Array.from({ length: regions.length + 1 }, () => []);
  for (let t = 0; t < at.length / 9; t++) p.fromArray(at, 9 * t).add(b.fromArray(at, 9 * t + 3)).add(c.fromArray(at, 9 * t + 6)).divideScalar(3).applyMatrix4(matrix).toArray(middles, 3 * t);
  let found: Surfaces | undefined;
  const picks = regions.map((r) => picker(r, middles, () => (found ??= surfacesOf(at, matrix))));
  for (let t = 0; t < at.length / 9; t++) own.at(picks.findIndex((pick) => pick(t)))!.push(t);
  return { pieces: own.slice(0, -1).map((some) => (some.length ? shapeOf(some, loose) : null)), rest: shapeOf(own.at(-1)!, loose) };
}

/** `regions` are in the frame that `matrix` takes the shape to. */
export function zonesOf(shape: THREE.BufferGeometry, matrix: THREE.Matrix4, regions: readonly Region[]): Zones {
  const all = known.get(shape) ?? new Map<string, Zones>(), key = JSON.stringify([matrix.elements, regions]), zones = all.get(key) ?? cut(shape, matrix, regions);
  known.set(shape, all.set(key, zones));
  return zones;
}
