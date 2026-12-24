/** Goods: what belts carry, machines work on, and people and robots take. */
import type { Vec3 } from '../math/linear/vec';
import type { Pose } from './types';

export interface GoodKind {
  label: string;
  /** Length, width and height (m), upright as it rides. */
  size: Vec3;
  /** kg. */
  mass: number;
}

export const GOODS = {
  carton: { label: 'Carton', size: [0.4, 0.3, 0.25], mass: 5 },
  tote: { label: 'Tote', size: [0.4, 0.3, 0.22], mass: 6 },
  blank: { label: 'Metal block', size: [0.12, 0.08, 0.06], mass: 1.6 },
  bar: { label: 'Round bar', size: [0.06, 0.06, 0.1], mass: 2.2 },
} satisfies Record<string, GoodKind>;

export type GoodId = keyof typeof GOODS;

export interface Good {
  id: string;
  what: GoodId;
  size: Vec3;
  mass: number;
  /** What has been done to it, in order: 'milled', 'sealed'. */
  done: string[];
  /** The item that carries it; null on the floor or in a robot's hand. */
  on: string | null;
  /** The robot that holds it, by its key on the stage. */
  by: string | null;
  /** The middle of its underside, in the frame of the item that carries it, or on the stage. */
  at: Pose;
}

/** How long a good is along a line it is turned `yaw` from. */
export const lengthAlong = ({ size: [l, w] }: Good, yaw: number): number => Math.abs(l * Math.cos(yaw)) + Math.abs(w * Math.sin(yaw));
