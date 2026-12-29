/** Many pieces, each in a colour of its own, as one shape: a carton with its tape and label, or a whole load, is one draw. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../../core/math/linear/vec';
import { once, plainly } from '../paints';

export type Side = 'x' | '-x' | 'y' | '-y' | 'z';

const FACING: Record<Side, THREE.Matrix4> = {
  x: new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)),
  '-x': new THREE.Matrix4().makeBasis(new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)),
  y: new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)),
  '-y': new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)),
  z: new THREE.Matrix4(),
};
/** A sheet lies this far off what it is stuck on (m). */
const OFF = 0.0006;

export const tinted = (roughness = 0.82): THREE.MeshStandardMaterial => once(`tinted ${roughness}`, () => plainly(new THREE.MeshStandardMaterial({ vertexColors: true, roughness })));

export class Pieces {
  private readonly parts: THREE.BufferGeometry[] = [];

  add(shape: THREE.BufferGeometry, color: THREE.ColorRepresentation): this {
    const g = shape.index ? shape.toNonIndexed() : shape, { r, g: green, b } = new THREE.Color(color), n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(Float32Array.from({ length: 3 * n }, (_, i) => [r, green, b][i % 3]), 3));
    g.deleteAttribute('uv');
    this.parts.push(g);
    return this;
  }

  /** A box with the middle of its underside at `at`; `edge` rounds it off. */
  box([l, w, h]: Readonly<Vec3>, color: THREE.ColorRepresentation, [x, y, z]: Readonly<Vec3> = [0, 0, 0], yaw = 0, edge = 0): this {
    const g = edge ? new RoundedBoxGeometry(l, w, h, 1, edge) : new THREE.BoxGeometry(l, w, h);
    return this.add(g.rotateZ(yaw).translate(x, y, z + h / 2), color);
  }

  /** Something flat stuck on a side, its outline in the plane of that side: to the right and up as it is looked at, from `at` on. */
  sheet(side: Side, outline: readonly (readonly [number, number])[], color: THREE.ColorRepresentation, [x, y, z]: Readonly<Vec3>): this {
    const g = new THREE.ShapeGeometry(new THREE.Shape(outline.map(([u, v]) => new THREE.Vector2(u, v))));
    return this.add(g.translate(0, 0, OFF).applyMatrix4(FACING[side]).translate(x, y, z), color);
  }

  shape(): THREE.BufferGeometry {
    const one = mergeGeometries(this.parts);
    this.parts.forEach((p) => p.dispose());
    return one;
  }

  mesh(roughness?: number): THREE.Mesh {
    return inTints(this.shape(), roughness);
  }
}

/** One that others may have too is marked, so that it isn't thrown away with one of them. */
export function inTints(shape: THREE.BufferGeometry, roughness?: number, shared = false): THREE.Mesh {
  const m = new THREE.Mesh(shape, tinted(roughness));
  [m.castShadow, m.receiveShadow, m.userData.shared] = [true, true, shared];
  return m;
}

/** The same shape at many places, each a little lighter or darker, in one draw. */
export function many(shape: THREE.BufferGeometry, places: readonly { at: THREE.Matrix4; tone: number }[], roughness?: number): THREE.InstancedMesh {
  const all = new THREE.InstancedMesh(shape, tinted(roughness), places.length), color = new THREE.Color();
  places.forEach(({ at, tone }, i) => {
    all.setMatrixAt(i, at);
    all.setColorAt(i, color.setScalar(tone));
  });
  [all.castShadow, all.receiveShadow, all.userData.shared] = [true, true, true];
  return all;
}

/** A rectangle round a point of a side. */
export const patch = (w: number, h: number, u = 0, v = 0): [number, number][] => [[u - w / 2, v - h / 2], [u + w / 2, v - h / 2], [u + w / 2, v + h / 2], [u - w / 2, v + h / 2]];
