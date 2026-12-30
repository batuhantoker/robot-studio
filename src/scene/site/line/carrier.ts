/** Draws what panels hang on: a trolley with its drive on the rail, and under it a frame that has the panel by its lower edge, made to its size, or two bars that a wheel lies on. */
import * as THREE from 'three';
import { BARS, HOOK, hooksOf } from '../../../core/site/line/hangers/hooks';
import { LOOP, hungAs } from '../../../core/site/line/hangers/track';
import { partOf } from '../../../core/site/products/all';
import { PAINT, paint } from '../paints';
import { bar, block, merged } from '../shapes';

/** Of its tubes, and the air between them and the panel (m). */
const TUBE = HOOK.wide, AIR = 0.03;

/** In the frame of its place on the loop: x out of it, y back along it, and z up from the floor. */
export function drawCarrier(what: string): THREE.Mesh {
  const g = new THREE.Group(), { by, size: [across] } = partOf(what), isRound = by === 'bolts', { in: inner, out, front, back, low, high } = hungAs(what), frame = paint('#d9822b', 0.5, 0.1), { rail } = LOOP;
  const mid = (back - front) / 2, half = (BARS * (front + back)) / 2, hooks = isRound ? [mid - half, mid + half].map((y) => ({ y, low })) : hooksOf(what), [first, last] = hooks.map(({ y }) => y), middle = (first + last) / 2;
  const x = -inner - AIR - TUBE / 2, top = high - 0.12;
  // It rides on the lower flange of the rail, with a wheel on either side of the web.
  for (const s of [1, -1]) for (const y of [0.11, -0.11]) bar(g, 0.035, PAINT.rubber(), [s * 0.018, y, rail + 0.047], [s * 0.042, y, rail + 0.047], 14);
  for (const s of [1, -1]) block(g, [0.012, 0.32, 0.11], PAINT.steel(), s * 0.055, 0, rail - 0.02);
  block(g, [0.12, 0.34, 0.07], PAINT.trim(), 0, 0, rail - 0.09);
  block(g, [0.1, 0.16, 0.1], PAINT.blue(), 0, 0.02, rail - 0.19);
  bar(g, 0.022, PAINT.steel(), [0, 0, rail - 0.19], [0, 0, high + 0.16], 12);
  // Over the panel its yoke goes back to the frame behind it.
  bar(g, TUBE / 2, frame, [0.03, 0, high + 0.16], [x, 0, high + 0.16], 10);
  bar(g, TUBE / 2, frame, [x, 0, high + 0.16], [x, middle * 0.5, top], 10);
  for (const z of [top, low + 0.12]) block(g, [TUBE, last - first + TUBE, TUBE], frame, x, middle, z - TUBE / 2);
  for (const [i, { y, low: edge }] of hooks.entries()) {
    block(g, [AIR + 0.012, 0.05, 0.05], PAINT.rubber(), -inner - AIR / 2, y, top - 0.025);
    if (isRound) {
      // A bar with a rubber sleeve along the tread, and a ring at its end that the wheel can't roll over.
      const a = Math.asin(BARS), far = across / 2 + TUBE / 2, [aside, z] = [middle + (i ? far : -far) * Math.sin(a), LOOP.hold - far * Math.cos(a)];
      block(g, [TUBE, TUBE, top - z], frame, x, aside, z);
      bar(g, TUBE / 2, frame, [x, aside, z], [-inner, aside, z], 12);
      bar(g, TUBE / 2, PAINT.rubber(), [-inner, aside, z], [out + 0.008, aside, z], 16);
      bar(g, TUBE, frame, [out + 0.008, aside, z], [out + 0.022, aside, z], 20);
      continue;
    }
    block(g, [TUBE, TUBE, top - edge + 0.05], frame, x, y, edge - 0.05);
    block(g, [inner + out + AIR + TUBE + 0.03, TUBE, 0.03], frame, (out - inner - AIR - TUBE + 0.03) / 2, y, edge - 0.045);
    block(g, [inner + out, TUBE + 0.01, 0.015], PAINT.rubber(), (out - inner) / 2, y, edge - 0.015);
    block(g, [0.02, TUBE, HOOK.lip + 0.03], frame, out + 0.02, y, edge - 0.03);
  }
  return merged(g).children[0] as THREE.Mesh;
}
