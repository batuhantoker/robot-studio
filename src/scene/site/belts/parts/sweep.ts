/** Draws a section out along a way: the frames, rails and belts of conveyors, whether they lead straight on, up or round. */
import * as THREE from 'three';
import type { Pose } from '../../../../core/site/types';

/** A point of a section: metres to the left of the way, and up from it. */
export type Point = readonly [left: number, up: number];

interface Station {
  at: THREE.Vector3;
  left: THREE.Vector3;
  up: THREE.Vector3;
  /** Metres from the start. */
  s: number;
}

/** Where the way is, and what is left and up there; a tilt may go all the way round, as a belt does at its ends. */
function stations(way: readonly Pose[]): Station[] {
  let s = 0;
  return way.map(({ x, y, z, yaw, tilt = 0 }, i) => {
    const before = way[i - 1];
    if (before) s += Math.hypot(x - before.x, y - before.y, z - before.z);
    const c = Math.cos(yaw), n = Math.sin(yaw), t = Math.sin(tilt);
    return { at: new THREE.Vector3(x, y, z), left: new THREE.Vector3(-n, c, 0), up: new THREE.Vector3(-c * t, -n * t, Math.cos(tilt)), s };
  });
}

/** `section` goes round anticlockwise where left is drawn to the right; one that isn't `closed` is a sheet, seen from the side its last point is right of. */
export function sweep(way: readonly Pose[], section: readonly Point[], closed = true): THREE.BufferGeometry {
  const along = stations(way), position: number[] = [], normal: number[] = [], uv: number[] = [];
  const put = ({ at, left, up }: Station, [a, b]: Point, n: THREE.Vector3, u: number, v: number) => {
    position.push(at.x + left.x * a + up.x * b, at.y + left.y * a + up.y * b, at.z + left.z * a + up.z * b);
    normal.push(n.x, n.y, n.z);
    uv.push(u, v);
  };
  let across = 0;
  section.forEach((p, j) => {
    const q = section[(j + 1) % section.length], dx = q[0] - p[0], dy = q[1] - p[1], wide = Math.hypot(dx, dy);
    if (!closed && j === section.length - 1) return;
    const normals = along.map(({ left, up }) => left.clone().multiplyScalar(dy / wide).addScaledVector(up, -dx / wide));
    for (let i = 1; i < along.length; i++) {
      const [a, b, m, n] = [along[i - 1], along[i], normals[i - 1], normals[i]];
      for (const [st, pt, nn, v] of [[a, p, m, across], [a, q, m, across + wide], [b, q, n, across + wide], [a, p, m, across], [b, q, n, across + wide], [b, p, n, across]] as const) put(st, pt, nn, st.s, v);
    }
    across += wide;
  });
  if (closed) {
    const faces = THREE.ShapeUtils.triangulateShape(section.map(([x, y]) => new THREE.Vector2(x, y)), []);
    for (const [end, back] of [[along[0], true], [along[along.length - 1], false]] as const) {
      const out = end.left.clone().cross(end.up).multiplyScalar(back ? -1 : 1);
      for (const [i, j, k] of faces) for (const v of back ? [k, j, i] : [i, j, k]) put(end, section[v], out, section[v][0], section[v][1]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** A sweep as a part of a drawing. */
export function swept(parent: THREE.Object3D, way: readonly Pose[], section: readonly Point[], m: THREE.Material): THREE.Mesh {
  const mesh = new THREE.Mesh(sweep(way, section), m);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A box as a section: from one corner to the opposite one. */
export const oblong = (left0: number, up0: number, left1: number, up1: number): Point[] => [[left0, up0], [left1, up0], [left1, up1], [left0, up1]];

/** The other side of the way. */
export const mirrored = (section: readonly Point[]): Point[] => section.map(([a, b]): Point => [-a, b]).reverse();

/** The loop a belt runs in over a way: along it, round a drum of radius `r` at its end, back below, and round the first one. */
export function loop(way: readonly Pose[], r: number): Pose[] {
  const down = (p: Pose, by: number, tilt: number): Pose => ({ ...p, x: p.x + by * Math.sin(p.tilt ?? 0) * Math.cos(p.yaw), y: p.y + by * Math.sin(p.tilt ?? 0) * Math.sin(p.yaw), z: p.z - by * Math.cos(p.tilt ?? 0), tilt });
  const round = (p: Pose, from: number): Pose[] => Array.from({ length: 11 }, (_, i) => {
    const mid = down(p, r, 0), tilt = (p.tilt ?? 0) - from - (Math.PI * (i + 1)) / 12;
    return { ...mid, x: mid.x - r * Math.sin(tilt) * Math.cos(p.yaw), y: mid.y - r * Math.sin(tilt) * Math.sin(p.yaw), z: mid.z + r * Math.cos(tilt), tilt };
  });
  const below = [...way].reverse().map((p) => down(p, 2 * r, (p.tilt ?? 0) - Math.PI));
  return [...way, ...round(way[way.length - 1], 0), ...below, ...round(way[0], Math.PI), { ...way[0], tilt: (way[0].tilt ?? 0) - 2 * Math.PI }];
}
