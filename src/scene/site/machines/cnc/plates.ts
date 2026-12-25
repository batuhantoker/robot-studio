/** Sheets, frames and bars with broken edges, as machines are made of. */
import * as THREE from 'three';

type Span = readonly [from: number, to: number];

/** A rectangle with round corners, to be cut out or drawn out. */
export function rounded<T extends THREE.Path>(path: T, [x0, x1]: Span, [y0, y1]: Span, r: number): T {
  path.moveTo(x0 + r, y0).lineTo(x1 - r, y0);
  path.absarc(x1 - r, y0 + r, r, -Math.PI / 2, 0, false).lineTo(x1, y1 - r);
  path.absarc(x1 - r, y1 - r, r, 0, Math.PI / 2, false).lineTo(x0 + r, y1);
  path.absarc(x0 + r, y1 - r, r, Math.PI / 2, Math.PI, false).lineTo(x0, y0 + r);
  path.absarc(x0 + r, y0 + r, r, Math.PI, 1.5 * Math.PI, false);
  return path;
}

export const outline = (points: readonly (readonly [number, number])[]): THREE.Shape => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));

/** Which way a sheet faces; its outline is then in (y, z), (x, z) or (x, y). */
export type Faces = 'x' | 'y' | 'z';

const TURNED: Record<Faces, THREE.Matrix4> = {
  x: new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)),
  y: new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, -1, 0)),
  z: new THREE.Matrix4(),
};

/** An outline drawn out from one height to another along the way it faces, its edges broken by `edge`. */
export function sheet(parent: THREE.Object3D, faces: Faces, shape: THREE.Shape, [from, to]: Span, m: THREE.Material, edge = 0.003, curves = 5): THREE.Mesh {
  const thick = to - from, bevel = Math.min(edge, thick / 2 - 1e-4);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: thick - 2 * bevel, curveSegments: curves, bevelEnabled: edge > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: edge > 0.008 ? 3 : 1,
  });
  // Drawn out along -y where it faces y, so that it isn't mirrored.
  g.translate(0, 0, bevel + (faces === 'y' ? -to : from)).applyMatrix4(TURNED[faces]);
  const o = new THREE.Mesh(g, m);
  parent.add(o);
  return o;
}

/** A box between two corners with broken edges. */
export function slab(parent: THREE.Object3D, x: Span, y: Span, z: Span, m: THREE.Material, edge = 0.003, r = 0): THREE.Mesh {
  const shape = r ? rounded(new THREE.Shape(), x, y, r) : outline([[x[0], y[0]], [x[1], y[0]], [x[1], y[1]], [x[0], y[1]]]);
  return sheet(parent, 'z', shape, z, m, edge);
}

/** A frame round an opening, both with round corners. */
export function frame(parent: THREE.Object3D, faces: Faces, u: Span, v: Span, border: number, depth: Span, m: THREE.Material, r = 0.03, edge = 0.003): THREE.Mesh {
  const shape = rounded(new THREE.Shape(), u, v, r);
  shape.holes.push(rounded(new THREE.Path(), [u[0] + border, u[1] - border], [v[0] + border, v[1] - border], Math.max(0.004, r - border / 2)));
  return sheet(parent, faces, shape, depth, m, edge);
}

/** A body turned about an upright axis, from (radius, height) pairs going up. */
export function turnedBody(parent: THREE.Object3D, points: readonly (readonly [number, number])[], m: THREE.Material, x = 0, y = 0, sides = 28): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.LatheGeometry(points.map(([r, z]) => new THREE.Vector2(r, z)), sides).rotateX(Math.PI / 2), m);
  o.position.set(x, y, 0);
  parent.add(o);
  return o;
}

/** A hose or a pipe through some points. */
export function hose(parent: THREE.Object3D, r: number, points: readonly (readonly [number, number, number])[], m: THREE.Material, steps = 48): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), steps, r, 8), m);
  parent.add(o);
  return o;
}
