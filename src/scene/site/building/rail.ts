/** Draws a guard rail: ribbed steel rails between posts that are bolted to the floor. */
import * as THREE from 'three';
import { RAIL, type RailSet, planRail, topsOf } from '../../../core/site/building/rail';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { block, drum, merged, profile } from '../shapes';
import { plate, tube } from './parts/post';

const SHEET = 0.003, FOOT = 0.254, BOLT = 0.095;

/** The front of a rail from its lower edge up: how far out, from 0 to 1, and how high. */
const RIBS = [[0, 0], [1, 0.07], [1, 0.22], [0, 0.29], [0, 0.35], [1, 0.42], [1, 0.58], [0, 0.65], [0, 0.71], [1, 0.78], [1, 0.93], [0, 1]] as const;
const OUTLINE = [...RIBS, ...[...RIBS].reverse().map(([x, z]) => [x - SHEET / RAIL.deep, z] as const)].map(([x, z]) => [(x - 0.5) * (RAIL.deep - SHEET), z * RAIL.high] as const);

export const drawRail: Draw<RailSet> = (it) => {
  const group = new THREE.Group(), { posts, rails } = planRail(it), tops = topsOf(it.set), tall = tops.at(-1)!, yellow = PAINT.yellow();
  for (const { x, y, yaw } of posts) {
    const post = new THREE.Group();
    post.position.set(x, y, 0);
    post.rotation.z = yaw;
    group.add(post);
    tube(post, [RAIL.post, RAIL.post, tall - 0.006], yellow, 0, 0, 0, 0.01);
    tube(post, [RAIL.post + 0.004, RAIL.post + 0.004, 0.012], PAINT.plastic(), 0, 0, tall - 0.012, 0.01);
    plate(post, [FOOT, FOOT, 0.013], [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => [i * BOLT, j * BOLT]), yellow);
  }
  for (const { at, length } of rails) for (const top of tops) {
    const one = new THREE.Group(), low = top - RAIL.high - 0.01;
    one.position.set(at.x, at.y, low);
    one.rotation.z = at.yaw + Math.PI / 2;
    group.add(one);
    profile(one, OUTLINE, length, yellow);
    for (const s of [-1, 1]) {
      block(one, [RAIL.deep + 0.016, 0.01, RAIL.high + 0.01], yellow, 0, s * (length / 2 - 0.005), -0.005);
      for (const z of [0.32, 0.68]) drum(one, 0.011, 0.012, PAINT.steel(), -0.008, s * (length / 2 - 0.016), z * RAIL.high, 0.011, 6);
    }
  }
  return { group: merged(group) };
};
