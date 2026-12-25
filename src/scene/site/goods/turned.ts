/** A bar as the lathe leaves it: its skin where the chuck held it, and from there a shaft with steps, a groove, a taper and a bore. */
import * as THREE from 'three';
import { SHAFT } from '../../../core/site/machines/lathe/turning';
import { turnedBody } from '../machines/cnc/plates';
import { CUT, RAW } from './metal';

export function turned(): THREE.Group {
  const g = new THREE.Group(), { raw, foot, contour, groove: { from, to, r }, bore } = SHAFT, last = contour[contour.length - 1];
  /** Every step has edges of its own. */
  const ring = (a: readonly [number, number], b: readonly [number, number], m = CUT()) => {
    const o = turnedBody(g, [a, b], m, 0, 0, 64);
    o.castShadow = o.receiveShadow = true;
  };
  ring([0, 0], [raw, 0], RAW());
  ring([raw, 0], [raw, foot], RAW());
  ring([raw, foot], [last[1], foot]);
  // From the jaws to the end, the groove in the last but one of the steps.
  const up = [...contour].reverse().map(([z, x]): [number, number] => [x, z]), wall = up[1][0];
  const line: [number, number][] = [up[0], [wall, from], [r, from], [r, to], [wall, to], ...up.slice(1), [bore.r, SHAFT.top], [bore.r, bore.floor], [0, bore.floor]];
  for (let i = 1; i < line.length; i++) ring(line[i - 1], line[i]);
  return g;
}
