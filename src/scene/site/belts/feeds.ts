/** Draws the hoods goods come out of and go into, with strips that hang in front of the opening. */
import * as THREE from 'three';
import type { FeedMemory } from '../../../core/site/belts/feeds';
import type { Draw } from '../drawing';
import { PAINT, once } from '../paints';
import { block, merged, moving } from '../shapes';
import { legs, running } from './belt';

const LONG = 0.9, WALL = 0.03, OVER = 0.46;
const STRIPS = 6;

const strip = () => once('strip', () => new THREE.MeshStandardMaterial({ color: '#30353b', roughness: 0.75, side: THREE.DoubleSide }));

/** `mouth` is the side goods go through: +1 out of it, -1 into it. */
const hood = (mouth: 1 | -1): Draw<{ width: number; height: number }, FeedMemory> => ({ set: { width, height } }) => {
  const group = new THREE.Group(), wide = width + 0.08, belt = running(LONG, width);
  belt.mesh.position.z = height;
  group.add(belt.mesh);
  block(group, [LONG, width + 0.08, 0.1], PAINT.alu(), 0, 0, height - 0.101);
  for (const side of [-1, 1]) block(group, [LONG, WALL, OVER + 0.1], PAINT.panel(), 0, (side * (wide + WALL)) / 2, height - 0.1);
  block(group, [LONG, wide + 2 * WALL, WALL], PAINT.panel(), 0, 0, height + OVER);
  block(group, [WALL, wide, OVER], PAINT.trim(), (-mouth * (LONG - WALL)) / 2, 0, height);
  // A band in the colour that says which way: green comes in, red goes out.
  for (const side of [-1, 1]) block(group, [LONG * 0.7, 0.004, 0.05], mouth > 0 ? PAINT.green() : PAINT.red(), 0, side * (wide / 2 + WALL + 0.002), height + OVER - 0.12);
  legs(group, [-LONG / 2 + 0.12, LONG / 2 - 0.12], width, height - 0.1);
  const each = wide / STRIPS;
  for (let i = 0; i < STRIPS; i++) {
    const s = moving(new THREE.Mesh(new THREE.PlaneGeometry(each * 0.94, OVER - 0.02).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), strip()));
    s.position.set(mouth * (LONG / 2 - 0.02), -wide / 2 + each * (i + 0.5), height + OVER / 2);
    s.castShadow = true;
    group.add(s);
  }
  return { group: merged(group), pose: (m) => belt.ran(m.ran) };
};

export const drawInfeed = hood(1);
export const drawOutfeed = hood(-1);
