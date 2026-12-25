/** Draws a safety fence: yellow posts bolted to the floor, framed wire panels between them, and its door. */
import * as THREE from 'three';
import { type FenceMemory, planOf } from '../../../core/site/building/fence';
import { POST } from '../../../core/site/building/parts/fence-door';
import { AIR, type FenceSet } from '../../../core/site/building/parts/fence-plan';
import type { Spot } from '../../../core/site/types';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { block, merged } from '../shapes';
import { slidingDoor } from './parts/fence-door';
import { framed } from './parts/panel';
import { plate, tube } from './parts/post';

const there = (parent: THREE.Object3D, { x, y, yaw }: Spot): THREE.Group => {
  const g = new THREE.Group();
  g.position.set(x, y, 0);
  g.rotation.z = yaw;
  parent.add(g);
  return g;
};

function post(parent: THREE.Object3D, tall: number): void {
  tube(parent, [POST, POST, tall - 0.01], PAINT.yellow());
  tube(parent, [POST + 0.004, POST + 0.004, 0.012], PAINT.plastic(), 0, 0, tall - 0.012);
  plate(parent, [0.07, 0.17, 0.008], [[0, -0.06], [0, 0.06]], PAINT.plastic());
}

export const drawFence: Draw<FenceSet, FenceMemory> = (it) => {
  const { posts, panels, door, held } = planOf(it), group = new THREE.Group(), seeThrough = new THREE.Group();
  for (const { at, tall } of posts) post(there(group, at), tall);
  for (const { at, length, low, high } of panels) {
    const solid = there(group, at);
    framed(solid, there(seeThrough, at), length - 2 * AIR, low, high, (low + high) / 2);
    for (const x of [-1, 1]) for (const z of [low + 0.2, high - 0.25]) if (high - low > 0.5 || z < high - 0.2) block(solid, [0.024, 0.026, 0.05], PAINT.plastic(), (x * length) / 2, 0, z);
  }
  const pose = door ? slidingDoor(there(group, door.at), there(seeThrough, door.at), door, held) : undefined;
  return { group: merged(group), seeThrough: merged(seeThrough), pose };
};
