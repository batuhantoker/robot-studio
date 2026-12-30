/** What comes down in the press: the upper tool on its plate, with the rod and the two guides that go up into the head. The lower side of the tool is at z = 0. */
import * as THREE from 'three';
import { GOODS } from '../../../../core/site/loose/ready';
import { HEAD, LOWER, MIDDLE, OPEN, RAM, STROKE, UPPER } from '../../../../core/site/machines/press/size';
import { SQUEEZED } from '../../goods/pressed';
import { PAINT, paint } from '../../paints';
import { bar } from '../../shapes';
import { fused } from '../cnc/fused';
import { slab } from '../cnc/plates';
import { TOOL } from './frame';

type Span = [from: number, to: number];
const about = (middle: number, long: number): Span => [middle - long / 2, middle + long / 2];

export const ram = (): THREE.Mesh => fused('press ram', (g) => {
  const tool = TOOL(), dark = PAINT.frame(), steel = PAINT.steel(), chrome = paint('#dde3e8', 0.14, 0.95), plate = UPPER.high + RAM.high;
  // Hollow below: it closes over the block, all but what lies in the lower tool.
  const [l, w] = LOWER.cut, roof = GOODS.blank.size[2] - SQUEEZED - LOWER.nest, x = about(MIDDLE, UPPER.long), y = about(0, UPPER.wide);
  slab(g, x, y, [roof, UPPER.high], tool, 0);
  for (const s of [-1, 1]) {
    slab(g, x, s > 0 ? [w / 2, y[1]] : [y[0], -w / 2], [0, roof + 0.0005], tool, 0.0015);
    slab(g, s > 0 ? [MIDDLE + l / 2, x[1]] : [x[0], MIDDLE - l / 2], [-w / 2, w / 2], [0, roof + 0.0005], tool, 0.0015);
    slab(g, about(MIDDLE, 0.05), s > 0 ? [y[1] - 0.004, y[1] + 0.022] : [y[0] - 0.022, y[0] + 0.004], [UPPER.high - 0.016, UPPER.high], steel, 0.002);
    bar(g, 0.0075, steel, [MIDDLE, s * (y[1] + 0.012), UPPER.high - 0.022], [MIDDLE, s * (y[1] + 0.012), UPPER.high - 0.015], 6);
    for (const i of [-1, 1]) bar(g, 0.0085, steel, [MIDDLE + i * 0.1, s * 0.125, plate - 0.002], [MIDDLE + i * 0.1, s * 0.125, plate + 0.007], 6);
  }
  slab(g, about(MIDDLE, RAM.long), about(0, RAM.wide), [UPPER.high, plate], dark, 0.004, 0.012);
  // So long that they reach into the head when it is down.
  const long = HEAD.low - OPEN + STROKE + 0.03;
  bar(g, 0.034, chrome, [MIDDLE, 0, plate], [MIDDLE, 0, long], 36);
  bar(g, 0.046, steel, [MIDDLE, 0, plate - 0.001], [MIDDLE, 0, plate + 0.012], 36);
  for (const s of [-1, 1]) bar(g, 0.0135, chrome, [MIDDLE, s * 0.11, plate - 0.001], [MIDDLE, s * 0.11, long], 24);
});
