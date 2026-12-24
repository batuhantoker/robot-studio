/** A way of looking at a built stage: what is in the middle, from which side, how much of it is seen, and through which lens. */
import * as THREE from 'three';
import { turned } from '../../../core/site/frames';

export interface Look {
  /** The point looked at, in the stage's frame. */
  target: THREE.Vector3;
  /** Where the camera is from there (rad): round it from +x towards +y, and up from the floor. */
  turn: number;
  lift: number;
  /** Half the height of what is seen at the target (m), and the tangent of half the lens's angle. */
  size: number;
  lens: number;
}

/** Half the width and half the height of what is free of panels, in halves of the picture's height. */
export interface Frame {
  wide: number;
  high: number;
}

/** The studio's own lens. */
export const LENS = Math.tan(THREE.MathUtils.degToRad(16));
/** Straight down, but for the little that keeps the picture the right way up. */
export const DOWN = Math.PI / 2 - 1e-5;
/** Share of the frame that what is shown may fill. */
const FILL = 0.88;

export const corners = ({ min, max }: THREE.Box3): THREE.Vector3[] =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z));

/** A box of the scene in the frame of an object. */
export const boxIn = (frame: THREE.Object3D, box: THREE.Box3): THREE.Box3 => new THREE.Box3().setFromPoints(corners(box).map((p) => frame.worldToLocal(p)));

/** Across the picture, up in it, and towards the camera. */
export function axes({ turn, lift }: Pick<Look, 'turn' | 'lift'>): [THREE.Vector3, THREE.Vector3, THREE.Vector3] {
  const [c, s, flat, up] = [Math.cos(turn), Math.sin(turn), Math.cos(lift), Math.sin(lift)];
  return [new THREE.Vector3(-s, c, 0), new THREE.Vector3(-up * c, -up * s, flat), new THREE.Vector3(flat * c, flat * s, up)];
}

export const eyeOf = (look: Look): THREE.Vector3 => axes(look)[2].multiplyScalar(look.size / look.lens).add(look.target);

export function lookFrom(eye: THREE.Vector3, target: THREE.Vector3, lens: number): Look {
  const d = eye.clone().sub(target), far = Math.max(d.length(), 1e-9);
  return { target: target.clone(), turn: Math.atan2(d.y, d.x), lift: Math.asin(THREE.MathUtils.clamp(d.z / far, -1, 1)), size: far * lens, lens };
}

/** On the way from one look to another, turning the short way round. */
export function between(a: Look, b: Look, u: number): Look {
  const e = u * u * (3 - 2 * u), by = (p: number, q: number) => p * (q / p) ** e;
  return {
    target: a.target.clone().lerp(b.target, e), turn: a.turn + turned(b.turn - a.turn) * e, lift: a.lift + (b.lift - a.lift) * e,
    size: by(a.size, b.size), lens: by(a.lens, b.lens),
  };
}

/** Whether two looks give the same picture, near enough. */
export const alike = (a: Look, b: Look): boolean =>
  a.target.distanceTo(b.target) < 0.05 * a.size && Math.abs(Math.log(a.size / b.size)) < 0.05 && axes(a)[2].angleTo(axes(b)[2]) < 0.03;

/** Whether all of the points are in the frame. */
export function sees(look: Look, points: readonly THREE.Vector3[], { wide, high }: Frame): boolean {
  const [right, up, back] = axes(look), eye = eyeOf(look);
  return points.map((p) => p.clone().sub(eye)).every((p) => {
    const reach = -p.dot(back) * look.lens;
    return Math.abs(p.dot(right)) <= reach * wide && Math.abs(p.dot(up)) <= reach * high;
  });
}

/** From one side, as near as still shows all of the points, in the middle of the frame. */
export function fitted(points: readonly THREE.Vector3[], from: Pick<Look, 'turn' | 'lift' | 'lens'>, { wide, high }: Frame): Look {
  const [right, up, back] = axes(from), depths = points.map((p) => p.dot(back)), heights = points.map((p) => p.z);
  // Where the two edges of the picture would have to pass on one axis if the camera stood at depth 0.
  const edges = (axis: THREE.Vector3, tan: number) => [1, -1].map((side) => Math.max(...points.map((p, i) => side * p.dot(axis) + tan * depths[i])));
  const [across, upward] = [from.lens * wide * FILL, from.lens * high * FILL], [r, l] = edges(right, across), [t, b] = edges(up, upward);
  const eye = Math.max((r + l) / (2 * across), (t + b) / (2 * upward)), y = (t - b) / 2;
  // The view turns about something as high as the middle of what it shows.
  const middle = (Math.min(...heights) + Math.max(...heights)) / 2, [near, far] = [Math.max(...depths), Math.min(...depths)];
  const depth = THREE.MathUtils.clamp(back.z > 0.1 ? (middle - y * up.z) / back.z : (near + far) / 2, far, near);
  return { ...from, target: right.multiplyScalar((r - l) / 2).addScaledVector(up, y).addScaledVector(back, depth), size: (eye - depth) * from.lens };
}
