/** Where the cube comes to rest on a hand's palm. */
import * as THREE from 'three';
import { type Mat3, matVec, transpose } from '../../../../../core/math/linear/mat3';
import { type Transform, compose, invert } from '../../../../../core/math/linear/transform';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type RobotSession, pose } from '../../../../robots/session';
import { basis, local, unit } from './vectors';

/**
 * The Shadow's cube rests with its near edge on the thenar pad and its far edge on the flat of the palm by the
 * finger bases, tipped 6° towards the fingers (measured against palm.obj); the left hand is the mirror image.
 */
export function shadowRest(side: 'rh' | 'lh'): Transform {
  const t = (6 * Math.PI) / 180;
  return { p: [side === 'rh' ? -0.005 : 0.005, -0.0434, 0.062], R: [1, 0, 0, 0, Math.sin(t), -Math.cos(t), 0, Math.cos(t), Math.sin(t)] };
}

/**
 * Where a cube of this hand's size comes to rest: just short of the knuckles, a little towards the little finger,
 * on whatever of the palm is highest under it, tipped to touch near and far if the palm slopes.
 */
export function restOn(s: RobotSession, qOpen: number[], palm: Transform, axes: Mat3, row: Vec3, scale: number, mirror: boolean): Transform {
  const half = 0.0285 * scale;
  const toAxes = (p: Vec3) => matVec(transpose(axes), p);
  const fromAxes = (p: Vec3) => matVec(axes, p);
  const r = toAxes(row);
  const centre: Vec3 = [r[0] - 0.005 * scale * (mirror ? -1 : 1), r[1] - half - 0.007 * scale, r[2]];
  pose(s, qOpen, 0, s.defaultFocus);
  const root = s.assembly.root;
  root.updateMatrixWorld(true);
  const world = new THREE.Matrix4().copy(root.matrixWorld);
  const toWorld = (p: Vec3) => new THREE.Vector3(...local(palm, fromAxes(p))).applyMatrix4(world);
  const back = new THREE.Matrix4().copy(world).invert();
  const solids: THREE.Object3D[] = [];
  root.traverseVisible((o) => (o as THREE.Mesh).isMesh && solids.push(o));
  const ray = new THREE.Raycaster();
  const hits: { at: number; h: number }[] = [];
  for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
    const top: Vec3 = [centre[0] + (i / 2) * half * 0.9, centre[1] + (j / 2) * half * 0.9, centre[2] + 0.25 * scale];
    const below: Vec3 = [top[0], top[1], top[2] - 1];
    const from = toWorld(top);
    ray.set(from, toWorld(below).sub(from).normalize());
    const hit = ray.intersectObjects(solids, false)[0];
    if (!hit) continue;
    const p = hit.point.clone().applyMatrix4(back);
    const inPalm = toAxes(local(invert(palm), [p.x, p.y, p.z]));
    hits.push({ at: inPalm[1] - centre[1], h: inPalm[2] });
  }
  // The lowest plane that clears every hit, over a range of tilts; the one that sits closest to the palm wins.
  let best = { slope: 0, base: hits.length ? Math.max(...hits.map((x) => x.h)) : centre[2], gap: Infinity };
  for (let deg = -6; deg <= 10 && hits.length; deg++) {
    const slope = -Math.tan((deg * Math.PI) / 180);
    const base = Math.max(...hits.map((x) => x.h - slope * x.at));
    const gap = hits.reduce((sum, x) => sum + base + slope * x.at - x.h, 0) / hits.length;
    if (gap < best.gap) best = { slope, base, gap };
  }
  const n = unit([0, -best.slope, 1]);
  const along = unit([0, 1, best.slope]);
  const bottom: Vec3 = [centre[0], centre[1], best.base];
  const c: Vec3 = [bottom[0] + n[0] * half, bottom[1] + n[1] * half, bottom[2] + n[2] * half];
  const e1: Vec3 = [1, 0, 0];
  return { p: fromAxes(c), R: compose({ R: axes, p: [0, 0, 0] }, { R: basis(e1, along, n), p: [0, 0, 0] }).R };
}
