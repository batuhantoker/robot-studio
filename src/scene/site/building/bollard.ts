/** Draws a bollard: a yellow tube with a domed top and two black bands, on a plate bolted to the floor. */
import * as THREE from 'three';
import type { BollardSet } from '../../../core/site/building/bollard';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { drum, merged } from '../shapes';
import { plate } from './parts/post';

const BAND = 0.1, SIDES = 40;

export const drawBollard: Draw<BollardSet> = ({ set }) => {
  const group = new THREE.Group(), r = Number(set.wide) / 2000, dome = 0.3 * r, tall = set.height - dome, foot = r < 0.06 ? 0.2 : 0.25, bolt = foot / 2 - 0.028;
  plate(group, [foot, foot, r < 0.06 ? 0.01 : 0.015], [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => [x * bolt, y * bolt]), PAINT.yellow());
  const ends = [0, tall - 3.5 * BAND, tall - 2.5 * BAND, tall - 1.5 * BAND, tall - 0.5 * BAND, tall];
  ends.slice(1).forEach((to, i) => drum(group, r, to - ends[i], i % 2 ? PAINT.plastic() : PAINT.yellow(), 0, 0, ends[i], r, SIDES));
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, SIDES, 8, 0, 2 * Math.PI, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.3), PAINT.yellow());
  top.position.z = tall;
  top.castShadow = top.receiveShadow = true;
  group.add(top);
  return { group: merged(group) };
};
