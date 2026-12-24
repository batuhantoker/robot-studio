/** Draws a workbench: a wooden top with a steel edge, a square frame, and a shelf below. */
import * as THREE from 'three';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { block, drum, merged } from '../shapes';

const TOP = 0.04, LEG = 0.05;

export const drawBench: Draw<{ length: number; depth: number; height: number }> = ({ set: { length, depth, height } }) => {
  const group = new THREE.Group(), x = (depth - LEG) / 2, y = (length - LEG) / 2;
  block(group, [depth, length, TOP], PAINT.top(), 0, 0, height - TOP);
  block(group, [depth + 0.004, length + 0.004, 0.008], PAINT.steel(), 0, 0, height - TOP);
  for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    block(group, [LEG, LEG, height - TOP - 0.02], PAINT.frame(), i * x, j * y, 0.02);
    drum(group, 0.032, 0.02, PAINT.plastic(), i * x, j * y);
  }
  for (const i of [-1, 1]) block(group, [LEG * 0.7, length - 2 * LEG, LEG], PAINT.frame(), i * x, 0, height - TOP - LEG);
  for (const j of [-1, 1]) block(group, [depth - 2 * LEG, LEG * 0.7, LEG], PAINT.frame(), 0, j * y, height - TOP - LEG);
  block(group, [depth - LEG, length - LEG, 0.018], PAINT.frame(), 0, 0, 0.2);
  return { group: merged(group) };
};
