/**
 * Shadows for a place far larger than one map shows sharply: the view is cut into slices by depth, the near ones short,
 * and each has a map of its own. A map lies on a grid of texels that is fixed to the stage and keeps its size as long as
 * it can, so that the edges of shadows hold still while the view moves.
 */
import * as THREE from 'three';
import { type Eight, cornersOf, shared } from './overlap';

export const SLICES = 3;
/** A slice reaches at least this many times as far as it begins: a view from high above needs only one. */
const LEAST = 1.6;
/** The last part of a slice, in which it gives way to the next. */
const FADE = 0.2;
/** Map sizes come in steps, and a map goes down one only when it fits with some room. */
const STEP = 1.25, SLACK = 0.9;
/** Texels round what is seen, for the filter to reach into. */
const RIM = 5;
/** Deeper than anything: the end of a slice that has none. */
export const NEVER = 1e10;

export interface Slice {
  /** Depths in the view (m): where it begins, where it ends, and from where on the next shows through. */
  begin: number;
  end: number;
  fade: number;
  /** Its map as the light sees it: the middle, and the width of a texel (m). */
  x: number;
  y: number;
  texel: number;
  /** All that throws a shadow into it lies in front of these. */
  sides: THREE.Plane[];
}

/** What is seen, in the stage's frame. */
export interface Sight {
  eye: THREE.Vector3;
  ahead: THREE.Vector3;
  /** From the eye to the corners of the view one metre ahead. */
  rays: readonly THREE.Vector3[];
}

export function sightOf(camera: THREE.PerspectiveCamera, stage: THREE.Matrix4): Sight {
  const toStage = stage.clone().invert().multiply(camera.matrixWorld), eye = new THREE.Vector3().setFromMatrixPosition(toStage);
  const rays = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, y]) => {
    const p = new THREE.Vector3(x, y, -1).applyMatrix4(camera.projectionMatrixInverse);
    return p.divideScalar(-p.z).applyMatrix4(toStage).sub(eye);
  });
  return { eye, ahead: new THREE.Vector3(0, 0, -1).transformDirection(toStage), rays };
}

const piece = ({ eye, rays }: Sight, begin: number, end: number): Eight =>
  [begin, end].flatMap((depth) => rays.map((r) => r.clone().multiplyScalar(depth).add(eye)));

/** Across, up, and towards the light. Across is as the stage's x is seen: most of what stands there is square to it, and its edges then have no steps. */
export type Axes = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];

export function axesTo(light: THREE.Vector3): Axes {
  const towards = light.clone().normalize(), across = new THREE.Vector3(1, 0, 0).projectOnPlane(towards).normalize();
  return [across, new THREE.Vector3().crossVectors(towards, across), towards];
}

export function span(points: readonly THREE.Vector3[], axis: THREE.Vector3): [number, number] {
  const at = points.map((p) => p.dot(axis));
  return [Math.min(...at), Math.max(...at)];
}

export class Cascades {
  /** The width each map has now (m). */
  private readonly widths = new Array<number>(SLICES).fill(0);

  /** The slices, nearest first, for what is seen of `box` from no nearer than `nearest`, with maps `texels` wide. None when it is out of sight. */
  fit(sight: Sight, axes: Axes, box: THREE.Box3, nearest: number, texels: number): Slice[] {
    const whole = cornersOf(box), from = sight.eye.dot(sight.ahead);
    const seen = shared(piece(sight, nearest, NEVER / 1e4), whole);
    if (!seen.length) return [];
    const [first, last] = span(seen, sight.ahead).map((d) => d - from), ratio = Math.max(LEAST, (last / first) ** (1 / SLICES));
    const slices: Slice[] = [];
    for (let i = 0, near = first; i < SLICES && near < last; i++) {
      const end = first * ratio ** (i + 1), begin = slices[i - 1]?.fade ?? 0, over = i === SLICES - 1 || end >= last;
      const part = shared(piece(sight, Math.max(begin, nearest), over ? last * 1.01 : end), whole);
      slices.push({ begin, end: over ? NEVER : end, fade: over ? NEVER : end - FADE * (end - near), ...this.map(i, part, axes, sight.ahead, texels) });
      near = end;
    }
    return slices;
  }

  /** The map that shows all of `seen`. */
  private map(i: number, seen: THREE.Vector3[], [across, up, towards]: Axes, ahead: THREE.Vector3, texels: number): Omit<Slice, 'begin' | 'end' | 'fade'> {
    const [[x0, x1], [y0, y1]] = [span(seen, across), span(seen, up)], need = Math.max(x1 - x0, y1 - y0, 0.1) / (1 - (2 * RIM) / texels);
    if (need > this.widths[i] || need < (this.widths[i] / STEP) * SLACK) this.widths[i] = STEP ** Math.ceil(Math.log(need) / Math.log(STEP));
    const texel = this.widths[i] / texels, onGrid = (v: number) => Math.round(v / texel) * texel;
    // Maps are square and lie as the light does; what is seen is a strip across the view.
    const sides = [across, up, ahead.clone().projectOnPlane(towards).normalize()].flatMap((axis) => {
      const [low, high] = span(seen, axis);
      return [new THREE.Plane(axis.clone(), RIM * texel - low), new THREE.Plane(axis.clone().negate(), RIM * texel + high)];
    });
    return { x: onGrid((x0 + x1) / 2), y: onGrid((y0 + y1) / 2), texel, sides };
  }
}
