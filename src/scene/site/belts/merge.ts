/** Draws a merge: a second line of narrow belts that ends at the edge of the main one, and an eye where goods of either wait for a gap. */
import * as THREE from 'three';
import { type MergeMemory, lanesOf } from '../../../core/site/belts/merge';
import { type ForkSet, joining } from '../../../core/site/belts/parts/fork';
import { inner } from '../../../core/site/belts/parts/rails';
import type { Draw } from '../drawing';
import { merged } from '../shapes';
import { drawFork, eye, mainBelt } from './parts/fork';

export const drawMerge: Draw<ForkSet, MergeMemory> = ({ set }) => {
  const group = new THREE.Group(), fork = joining(set), { width, length, hold, aside, ways, rail } = fork, hand = Math.sign(Math.sin(aside)), start = -length / 2, joint = start + lanesOf(fork).main.belts[1].from;
  const side = drawFork(group, fork, set.height, true), before = mainBelt(group, start, joint, fork, set.height), on = mainBelt(group, joint, length / 2, fork, set.height);
  eye(group, ways.main, hold - 0.02, -hand * rail);
  eye(group, ways.side, hold - 0.02, hand * inner(width));
  return {
    group: merged(group),
    pose({ ran }) {
      before(ran[0]);
      side(ran[1]);
      on(ran[2]);
    },
  };
};
