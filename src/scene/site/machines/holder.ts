/** Draws the part holder, and the part in it as robots work on it: it gets seen through as it is changed for the next one. */
import * as THREE from 'three';
import type { HolderMemory } from '../../../core/site/machines/holder';
import { type HolderSet, builtOf } from '../../../core/site/machines/holder/size';
import { seen } from '../../../core/site/surface/work';
import type { Draw } from '../drawing';
import { fade } from '../goods/fade';
import { merged } from '../shapes';
import { sheetOf } from './holder/part';
import { rack } from './holder/rack';

/** A board, and sheet metal (m). */
const THICK = { panel: 0.018, hood: 0.006, wing: 0.006 };

export const drawHolder: Draw<HolderSet, HolderMemory> = ({ set }) => {
  const group = new THREE.Group(), built = builtOf(set), part = sheetOf(built.patch, THICK[set.part]);
  rack(group, built, THICK[set.part]);
  merged(group).add(part.mesh);
  return {
    group,
    pose(m) {
      part.show(m);
      fade(part.mesh, seen(m, set.every));
    },
  };
};
