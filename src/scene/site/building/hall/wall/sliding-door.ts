/** The door across the back of a hangar: leaves behind each other on rails in the floor, with a row of windows in each. */
import * as THREE from 'three';
import type { Vec3 } from '../../../../../core/math/linear/vec';
import { type HallSet, LEAF, RAIL, type Wall, slidingDoor } from '../../../../../core/site/building/parts/shell';
import { out } from '../../../../../core/site/frames';
import { PAINT } from '../../../paints';
import { block, moving } from '../../../shapes';
import { Faces } from '../faces';
import { SKIN, ribbed, steelSkin } from '../made-of/skins';
import { FOOT } from './foot';

/** How wide the bars of a leaf's frame are (m). */
const BAR = 0.09;

export function drawSlidingDoor(full: THREE.Group, foot: THREE.Group, set: HallSet, wall: Wall): void {
  const { width, height, leaf, leaves, rails } = slidingDoor(set), steel = steelSkin('door'), half = leaf / 2;
  const faces = () => new Faces(set), sheet = faces(), panes = faces();
  /** A box in the frame of the wall. */
  const box = (to: THREE.Group, m: THREE.Material, x: number, deep: number, along: number, wide: number, z: number, high: number) => {
    const p = out(wall.at, { x: x + deep / 2, y: along, yaw: 0 });
    block(to, [deep, wide, high], m, p.x, p.y, z, wall.at.yaw);
  };
  const at = (x: number, along: number) => (u: number, v: number): Vec3 => {
    const p = out(wall.at, { x, y: along - u, yaw: 0 });
    return [p.x, p.y, v];
  };
  const [low, high] = [height * 0.52, height * 0.7], lights = Math.max(2, Math.round((leaf - 2 * BAR) / 0.8));
  for (const { rail, along } of leaves) {
    const x = 0.03 + rail * RAIL, inner = half - BAR;
    sheet.face(at(x + 0.03, along), [-inner, inner], [BAR, height - BAR], [{ from: -inner, to: inner, low, high }]);
    panes.face(at(x + 0.05, along), [-inner, inner], [low, high]);
    for (const s of [-1, 1]) box(full, steel, x, LEAF, along + s * (half - BAR / 2), BAR, FOOT, height - FOOT);
    for (const [z, h] of [[FOOT, BAR], [low - 0.06, 0.06], [high, 0.06], [height - BAR, BAR]]) box(full, steel, x + 0.005, LEAF - 0.01, along, 2 * inner, z, h);
    for (let i = 1; i < lights; i++) box(full, steel, x + 0.015, 0.03, along - inner + (2 * inner * i) / lights, 0.04, low, high - low);
    box(foot, steel, x, LEAF, along, leaf, 0.015, FOOT - 0.015);
  }
  full.add(moving(sheet.mesh(ribbed('#cfd6da', 0.2))), moving(panes.mesh(SKIN.sky())));
  box(full, steel, 0.01, rails * RAIL + 0.06, 0, width, height, 0.24);
  for (let i = 0; i < rails; i++) box(foot, PAINT.steel(), 0.03 + i * RAIL + LEAF / 2 - 0.015, 0.03, 0, width, 0, 0.008);
}
