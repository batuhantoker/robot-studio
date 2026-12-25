/** Draws a split: wheels that turn under the goods between two belts, and narrow belts to the side. */
import * as THREE from 'three';
import { parting } from '../../../core/site/belts/parts/fork';
import { type SplitMemory, type SplitSet, lanesOf } from '../../../core/site/belts/split';
import type { Draw } from '../drawing';
import { merged } from '../shapes';
import { drawFork, eye, mainBelt } from './parts/fork';
import { drawField } from './parts/wheels';

export const drawSplit: Draw<SplitSet, SplitMemory> = ({ set }) => {
  const group = new THREE.Group(), fork = parting(set), { length, hold, aside, ways, rail } = fork, start = -length / 2, [, wheels, on] = lanesOf(fork).main.belts;
  const side = drawFork(group, fork, set.height, false), before = mainBelt(group, start, start + wheels.from, fork, set.height), after = mainBelt(group, start + on.from, length / 2, fork, set.height), field = drawField(group, fork, set.height);
  eye(group, ways.main, hold - 0.06, -Math.sign(Math.sin(aside)) * rail);
  return {
    group: merged(group),
    pose({ ran, turns }) {
      before(ran[0]);
      field(turns, ran[1]);
      after(ran[2]);
      side(ran[3]);
    },
  };
};
