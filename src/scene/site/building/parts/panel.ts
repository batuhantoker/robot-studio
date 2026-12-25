/** A panel of a fence: wire in a frame of black tube. */
import type * as THREE from 'three';
import { PAINT } from '../../paints';
import { block } from '../../shapes';
import { wire } from './wire';

const DEEP = 0.02;

/** Upright over the origin; one that is high enough has a bar across it at `middle`. The wire goes to `seen`. */
export function framed(solid: THREE.Object3D, seen: THREE.Object3D, width: number, low: number, high: number, middle: number, tube = 0.03): void {
  const black = PAINT.plastic(), tall = high - low, inner = width - 2 * tube;
  if (inner < 0.02) return void block(solid, [width, DEEP, tall], black, 0, 0, low);
  for (const i of [-1, 1]) block(solid, [tube, DEEP, tall], black, (i * (width - tube)) / 2, 0, low);
  for (const z of [low, high - tube]) block(solid, [inner, DEEP, tube], black, 0, 0, z);
  if (tall > 1.5) block(solid, [inner, 0.014, 0.02], black, 0, 0, middle - 0.01);
  wire(seen, inner, tall - 2 * tube, low + tube);
}
