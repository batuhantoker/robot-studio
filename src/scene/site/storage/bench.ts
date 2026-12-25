/** Draws a workbench: a thick wooden top on a steel frame with a shelf below, and what it can have besides. */
import * as THREE from 'three';
import { type BenchSet, DRAWERS, LEG, SHELF, TOP } from '../../../core/site/storage/bench';
import { tube } from '../building/parts/post';
import type { Draw } from '../drawing';
import { PAINT, paint } from '../paints';
import { block, drum, merged } from '../shapes';
import { drawerFront } from './parts/fronts';
import { drawLamp, drawPanel, drawVice } from './parts/tools';

/** Boards glued side by side, seen at the ends as lines. */
function top(group: THREE.Group, { length, depth, height }: BenchSet): void {
  const boards = Math.round(depth / 0.09), w = depth / boards, dark = paint('#cdb48c', 0.62);
  block(group, [depth - 0.004, length - 0.004, TOP - 0.006], dark, 0, 0, height - TOP + 0.003);
  for (let i = 0; i < boards; i++) block(group, [w - 0.0012, length, TOP], i % 2 ? PAINT.top() : paint('#d5be99', 0.62), (i - (boards - 1) / 2) * w, 0, height - TOP);
}

/** A block of three drawers that hangs under the top. */
function drawers(group: THREE.Group, { length, depth, height }: BenchSet): void {
  const { wide, high } = DRAWERS, y = length / 2 - LEG - wide / 2, z = height - TOP - high, deep = depth - 2 * LEG - 0.032;
  block(group, [deep, wide, high], PAINT.panel(), -0.016, y, z);
  block(group, [0.002, wide - 0.024, high - 0.024], PAINT.trim(), deep / 2 - 0.016, y, z + 0.012);
  [0.11, 0.11, 0.15].reduce((from, h) => (drawerFront(group, deep / 2 - 0.015, y, from - h, wide - 0.026, h, PAINT.blue()), from - h), z + high - 0.014);
}

export const drawBench: Draw<BenchSet> = ({ set }) => {
  const { length, depth, height, panel, lamp, vice } = set, group = new THREE.Group(), x = (depth - LEG) / 2, y = (length - LEG) / 2, under = height - TOP;
  top(group, set);
  for (const [i, j] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    tube(group, [LEG, LEG, under - 0.03], PAINT.frame(), i * x, j * y, 0.03);
    drum(group, 0.007, 0.03, PAINT.steel(), i * x, j * y, 0.01, 0.007, 8);
    drum(group, 0.026, 0.012, PAINT.plastic(), i * x, j * y, 0, 0.02, 16);
  }
  for (const i of [-1, 1]) block(group, [LEG * 0.7, length - 2 * LEG, LEG], PAINT.frame(), i * x, 0, under - LEG);
  for (const j of [-1, 1]) for (const z of [under - LEG, SHELF.high - SHELF.thick - LEG]) block(group, [depth - 2 * LEG, LEG * 0.7, LEG], PAINT.frame(), 0, j * y, z);
  block(group, [LEG * 0.7, length - 2 * LEG, LEG], PAINT.frame(), -x, 0, SHELF.high - SHELF.thick - LEG);
  const shelf = depth * SHELF.deep;
  block(group, [shelf, length - LEG - 0.02, SHELF.thick], PAINT.top(), -(depth - LEG - shelf) / 2 + 0.01, 0, SHELF.high - SHELF.thick);
  if (length >= DRAWERS.from) drawers(group, set);
  if (panel) drawPanel(group, set);
  if (lamp) drawLamp(group, set);
  if (vice) drawVice(group, set);
  return { group: merged(group) };
};
