/** What each gripper handles, sized to its jaws: a block for two jaws, a can for three fingers, fruit for soft ones, a carton for a clamp or cups, a sheet for cups on a frame, a car's wheel for jaws with nut runners, a plate for a magnet. */
import type { EffectorKind } from '../robot/schema/types';
import type { TaskObject } from './types';

export interface GripRange {
  min: number;
  max: number;
  rest: number;
  takes?: string;
  cups?: [number, number, number][];
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi);

/** `s` is the effector's drawing scale; null for tools that do not grip. */
export function taskObject(kind: EffectorKind, s: number, grip: GripRange): TaskObject | null {
  if (kind === 'parallel') {
    const w = clamp(0.75 * s, grip.min * 2, grip.max * 0.7);
    const h = 1.15 * w;
    return { kind: 'block', label: 'Block', size: [w, w, h], hold: w, open: Math.min(grip.max, w + 0.5 * s), graspZ: 0.25 * h };
  }
  if (kind === 'three_finger') {
    const d = clamp(0.9 * grip.rest, grip.min * 1.3, grip.max * 0.75);
    const h = 1.3 * d;
    return { kind: 'can', label: 'Can', size: [d, d, h], hold: d, open: Math.min(grip.max, d + 0.6 * s), graspZ: 0.3 * h };
  }
  if (kind === 'soft_gripper') {
    const d = 1.8 * s, h = 0.82 * d, [name, label] = d < 0.12 ? ['tomato', 'Tomato'] as const : ['pumpkin', 'Pumpkin'] as const;
    // Fingers curl in under its widest part.
    return { kind: name, label, size: [d, d, h], hold: 0.83 * d, open: Math.min(grip.max, d + 0.9 * s), graspZ: 0.2 * s };
  }
  if (kind === 'carton_clamp') {
    const w = 3.4 * s, h = 2.3 * s;
    return { kind: 'carton', label: 'Carton', size: [w, 2.6 * s, h], hold: w, open: Math.min(grip.max, w + 0.9 * s), graspZ: 0.25 * h };
  }
  if (kind === 'suction') {
    // A little wider than the lip all round, or the cup would leak.
    const h = 0.7 * s;
    return { kind: 'carton', label: 'Carton', size: [2.2 * s, 1.7 * s, h], hold: grip.min, open: grip.max, graspZ: h };
  }
  if (kind === 'vacuum_pad') {
    const h = 2.2 * s;
    return { kind: 'carton', label: 'Carton', size: [6.6 * s, 4.7 * s, h], hold: grip.min, open: grip.max, graspZ: h };
  }
  if (kind === 'panel_gripper') {
    const h = 0.12 * s;
    return { kind: 'plate', label: 'Steel sheet', size: [6.6 * s, 3.5 * s, h], hold: grip.min, open: grip.max, graspZ: h };
  }
  if (kind === 'wheel_gripper') return { kind: 'wheel', label: 'Wheel', size: [grip.min, grip.min, 1.6 * s], hold: grip.min, open: grip.max, graspZ: 0.77 * s };
  if (kind === 'magnet') {
    const h = 0.32 * s;
    return { kind: 'plate', label: 'Steel plate', size: [2.8 * s, 2.1 * s, h], hold: grip.min, open: grip.max, graspZ: h };
  }
  return null;
}

/** How wide (m) parts lying about may be, across their narrower side, for a gripper to take them: between its jaws, or all under one of its cups. */
export function partWidths({ size }: TaskObject, { min, max, takes, cups }: GripRange): [number, number] {
  const made = Math.min(size[0], size[1]);
  return takes === 'top' ? [Math.min(made, ...(cups ?? []).map((c) => 2.2 * c[2])), Infinity] : [Math.min(made, 2 * min), Math.max(made, 0.6 * max)];
}
