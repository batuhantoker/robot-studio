/** Lamps under a roof: long rows of light in a shed, round ones under the arches of a hangar. */
import * as THREE from 'three';
import { type HallSet, framesOf, rise } from '../../../../../core/site/building/parts/shell';
import { PAINT } from '../../../paints';
import { block, drum, merged } from '../../../shapes';
import { SKIN } from '../made-of/skins';
import { deepOf } from './frames';

/** How many rows of lamps hang side by side. */
export const rowsOf = ({ width }: HallSet): number => Math.max(1, Math.round(width / 4.6));

const unlit = (o: THREE.Mesh): void => void (o.receiveShadow = false);

export function drawLamps(set: HallSet): THREE.Group {
  const g = new THREE.Group(), rows = rowsOf(set), frames = framesOf(set), low = set.height - deepOf(set) - 0.32;
  for (let i = 0; i < rows; i++) {
    const y = ((i + 0.5) / rows - 0.5) * set.width;
    if (set.type === 'hangar') {
      for (const x of frames.slice(1, -1)) {
        const z = set.height + rise(set, y) - deepOf(set) - 0.75;
        drum(g, 0.24, 0.12, PAINT.trim(), x, y, z, 0.1, 20);
        drum(g, 0.1, 0.16, PAINT.trim(), x, y, z + 0.12, 0.08, 12);
        unlit(drum(g, 0.22, 0.01, SKIN.lamp(), x, y, z - 0.01, 0.22, 20));
      }
      continue;
    }
    block(g, [set.length - 1.2, 0.07, 0.05], PAINT.panel(), 0, y, low + 0.05);
    for (let b = 1; b < frames.length; b++) for (const s of [-1, 1]) {
      const long = (frames[b] - frames[b - 1]) * 0.36, x = (frames[b] + frames[b - 1]) / 2 + (s * (frames[b] - frames[b - 1])) / 4;
      block(g, [long + 0.04, 0.13, 0.035], PAINT.panel(), x, y, low + 0.015);
      unlit(block(g, [long, 0.1, 0.015], SKIN.lamp(), x, y, low));
    }
  }
  return merged(g);
}
