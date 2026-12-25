/** Guide rails beside a belt: a light bar with a dark strip that goods slide along, on round posts that stand beside the frame. */
import * as THREE from 'three';
import { SIDE } from '../../../../core/site/belts/belt';
import type { Way } from '../../../../core/site/belts/parts/ride';
import type { Pose } from '../../../../core/site/types';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { mirrored, oblong, swept } from './sweep';

/** Over the belt, from and to, and how thick (m). */
export const RAIL = { low: 0.042, high: 0.085, thick: 0.012 };
/** How far a rail opens where goods come in, and over what length (m). */
const FLARE = 0.05, OPENS = 0.16;
/** Posts are no further apart than this (m). */
const APART = 0.6;

/** A group that stands at a place of the item's and looks the way that does. */
export function placed(parent: THREE.Object3D, { x, y, z, yaw }: Pose): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = yaw;
  parent.add(g);
  return g;
}

/** Where to draw a way at that bends between two of its places: at its ends, and every `step` radians there. */
export function places({ at }: Way, from: number, to: number, [a, b]: readonly [number, number], step = 0.05): number[] {
  const n = Math.max(1, Math.ceil(Math.abs(at(b).yaw - at(a).yaw) / step)), bent = Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);
  return [from, ...bent.filter((s) => s > from + 1e-3 && s < to - 1e-3), to];
}

export interface Rail {
  way: Way;
  bend: readonly [from: number, to: number];
  from: number;
  to: number;
  /** How far to the left of the way it lies, or to its right when negative. */
  left: number;
  /** Of the belt it goes along. */
  width: number;
  /** Whether it opens at its start. */
  opens?: boolean;
  /** No posts where the way bends: nothing is under it there. */
  free?: boolean;
}

export function rail(parent: THREE.Object3D, { way, bend, from, to, left, width, opens, free }: Rail): void {
  const hand = Math.sign(left), wide = (s: number) => Math.abs(left) + (opens ? FLARE * Math.max(0, 1 - (s - from) / OPENS) ** 2 : 0);
  const mouth = opens ? Array.from({ length: 13 }, (_, i) => from + (OPENS * i) / 12) : [];
  const line = [...new Set([...mouth, ...places(way, from, to, bend)])].sort((a, b) => a - b).map((s): Pose => {
    const p = way.at(s), out = hand * wide(s), turns = opens && s < from + OPENS ? (-2 * hand * FLARE * (1 - (s - from) / OPENS)) / OPENS : 0;
    return { ...p, x: p.x - Math.sin(p.yaw) * out, y: p.y + Math.cos(p.yaw) * out, yaw: p.yaw + Math.atan(turns) };
  });
  const { low, high, thick } = RAIL;
  for (const [section, m] of [[oblong(0, low, thick, high), PAINT.alu()], [oblong(-0.003, low + 0.008, 0, high - 0.008), PAINT.plastic()]] as const) swept(parent, line, hand > 0 ? section : mirrored(section), m);
  // The outer ones stand over the legs, clear of the plates at the ends of the frame.
  const first = from + (opens ? OPENS : 0.12), last = to - 0.15, n = Math.ceil((last - first) / APART), posts = n > 0 ? Array.from({ length: n + 1 }, (_, i) => first + ((last - first) * i) / n) : [(from + to) / 2];
  for (const s of posts) if (!free || s < bend[0] || s > bend[1]) post(placed(parent, way.at(s)), hand, wide(s), width / 2 + SIDE);
}

/** An upright beside the frame, held by a rod to that and by one to the rail. */
function post(at: THREE.Group, hand: number, reach: number, frame: number): void {
  const out = Math.max(reach + RAIL.thick + 0.014, frame + 0.012), mid = (RAIL.low + RAIL.high) / 2, m = PAINT.steel();
  bar(at, 0.007, m, [0, hand * out, -0.075], [0, hand * out, RAIL.high - 0.012], 10);
  bar(at, 0.007, m, [0, hand * (frame - 0.01), -0.064], [0, hand * (out + 0.008), -0.064], 10);
  bar(at, 0.007, m, [0, hand * (reach + RAIL.thick - 0.002), mid], [0, hand * (out + 0.008), mid], 10);
}
