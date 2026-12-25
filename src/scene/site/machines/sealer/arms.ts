/** The two rollers of the upper tape head: a carton swings the first one back and up as it comes, and once it has passed, the second one wipes the tape down behind it. A rod joins them, so they swing together. */
import * as THREE from 'three';
import { APPLY, CUT } from '../../../../core/site/machines/sealer/size';
import { PAINT } from '../../paints';
import { bar } from '../../shapes';
import { fused } from '../cnc/fused';
import { slab } from '../cnc/plates';

/** From pivot to roller, how high the pivots are over the carton, and the rollers (m). */
export const ARM = { long: 0.095, up: 0.04, r: 0.016 } as const;
const FULL = Math.acos((ARM.up - ARM.r) / ARM.long);
/** Where the first roller is on the way once it rides on top. */
export const RIDES = APPLY + ARM.long * Math.sin(FULL);

/** How far they swing (rad, 0 hanging down) for a carton whose edge is `past` the pivot: just so far that the roller touches it. */
function swungBy(past: number): number {
  const clear = (a: number) => {
    const x = ARM.long * Math.sin(a) - past, z = ARM.up - ARM.long * Math.cos(a);
    return x >= (z > 0 ? Math.sqrt(Math.max(0, ARM.r ** 2 - z ** 2)) : ARM.r);
  };
  if (clear(0)) return 0;
  let [low, high] = [0, FULL];
  for (let i = 0; i < 14; i++) [low, high] = clear((low + high) / 2) ? [low, (low + high) / 2] : [(low + high) / 2, high];
  return high;
}

export const swung = (back: number, front: number): number => Math.min(swungBy(front - APPLY), swungBy(CUT - back));
/** How high over the carton's top the middle of a roller is then. */
export const heightAt = (swing: number): number => ARM.up - ARM.long * Math.cos(swing);

/** One arm, hanging from its pivot at the origin. */
export const arm = (): THREE.Mesh => fused('sealer arm', (g) => {
  for (const s of [-1, 1]) {
    slab(g, [-0.009, 0.009], [Math.min(s * 0.027, s * 0.031), Math.max(s * 0.027, s * 0.031)], [-ARM.long - 0.009, 0.01], PAINT.alu(), 0.001, 0.008);
    bar(g, 0.006, PAINT.steel(), [0, s * 0.031, -ARM.long], [0, s * 0.0335, -ARM.long], 6);
  }
  bar(g, ARM.r, PAINT.rubber(), [0, -0.0255, -ARM.long], [0, 0.0255, -ARM.long], 28);
  bar(g, 0.006, PAINT.steel(), [0, -0.034, 0], [0, 0.034, 0], 12);
});
