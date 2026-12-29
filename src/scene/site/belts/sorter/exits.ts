/** Draws the exits of a sorter: rollers that are longer where parcels slide onto them, plates that catch these, and over it a board with the letter and a lamp. */
import * as THREE from 'three';
import { REACH, WIDE } from '../../../../core/site/belts/sorter/exits';
import type { Exit, Plan } from '../../../../core/site/belts/sorter/oval';
import { BOARD, flareOf } from '../../../../core/site/belts/sorter/shape';
import { upon } from '../../../../core/site/frames';
import { Pieces } from '../../goods/pieces';
import { PAINT, once } from '../../paints';
import { sign } from '../../parcels/letters';
import { bar, block, many, merged } from '../../shapes';
import { bearings, legs } from '../belt';
import { placed } from '../parts/guides';
import { R, turning } from '../rollers';

/** About from roller to roller, and the plates beside them: how thick, and how far over and under the rollers (m). */
const PITCH = 0.075, PLATE = 0.012, OVER = 0.09, UNDER = 0.1;
const LAMP = { free: new THREE.Color('#37c26a'), full: new THREE.Color('#ff9d1f') };

/** An upright plate along the floor plan from one point to another. */
function plate(g: THREE.Object3D, [x0, y0]: readonly [number, number], [x1, y1]: readonly [number, number], m: THREE.Material, height: number, up: number, down: number): void {
  block(g, [Math.hypot(x1 - x0, y1 - y0) + PLATE, PLATE, up + down], m, (x0 + x1) / 2, (y0 + y1) / 2, height - down, Math.atan2(y1 - y0, x1 - x0));
}

function stand(group: THREE.Group, { at, letter }: Exit, plan: Plan, height: number): void {
  const g = placed(group, upon(0, at.x, at.y, at.yaw)), { wide, from, to } = flareOf(plan), half = WIDE / 2, side = half + PLATE / 2 + 0.004, { x, thick, high, over, post } = BOARD, panel = PAINT.panel(), yellow = PAINT.yellow();
  const corners = [[from, -side - wide], [to, -side], [REACH - 0.02, -side]] as const;
  for (const [i, c] of corners.slice(1).entries()) plate(g, corners[i], c, panel, height, OVER, UNDER);
  plate(g, [from, side], [REACH - 0.02, side], panel, height, OVER, UNDER);
  // Their upper edges.
  for (const [i, c] of corners.slice(1).entries()) plate(g, corners[i], c, yellow, height, OVER + 0.008, -OVER);
  plate(g, [from, side], [REACH - 0.02, side], yellow, height, OVER + 0.008, -OVER);
  legs(g, [REACH - 0.15], WIDE, height - 0.12);
  bearings(g, REACH - 0.05, WIDE, height);
  const top = height + over + high;
  for (const s of [1, -1]) {
    block(g, [post, post, top], PAINT.frame(), x, s * BOARD.side);
    block(g, [0.11, 0.11, 0.012], PAINT.frame(), x, s * BOARD.side);
  }
  block(g, [0.03, 2 * BOARD.side, 0.03], PAINT.frame(), x, 0, top - 0.03);
  block(g, [thick, BOARD.wide, high - 0.02], PAINT.trim(), x, 0, height + over);
  const p = new Pieces();
  sign(p, letter, [BOARD.wide - 0.03, high - 0.05], { x, y: 0, z: height + over + high / 2 - 0.01, thick });
  g.add(p.mesh());
  bar(g, 0.02, PAINT.plastic(), [x, 0, top], [x, 0, top + 0.02], 14);
}

/** All of them; what is returned turns the rollers and lights the lamps. */
export function drawExits(group: THREE.Group, plan: Plan, height: number): (ran: number, full: readonly boolean[]) => void {
  const still = new THREE.Group(), { exits } = plan, { wide, from, to } = flareOf(plan), n = Math.round((REACH - from) / PITCH), pitch = (REACH - from) / n, { material, ran: turn } = turning();
  for (const e of exits) stand(still, e, plan, height);
  group.add(merged(still));
  const tubes = many(group, n * exits.length, new THREE.CylinderGeometry(R, R, 1, 16), material, () => [0, 0, 0]);
  const at = new THREE.Matrix4(), own = new THREE.Matrix4();
  exits.forEach(({ at: { x, y, yaw } }, e) => {
    at.makeRotationZ(yaw).setPosition(x, y, 0);
    for (let i = 0; i < n; i++) {
      const out = from + (i + 0.5) * pitch, more = wide * Math.max(0, 1 - (out + pitch / 2 - from) / (to - from)), long = WIDE + more - 0.01;
      tubes.setMatrixAt(e * n + i, own.makeRotationY(i * 2.4).scale(new THREE.Vector3(1, long, 1)).setPosition(out, -more / 2, height - R).premultiply(at));
    }
  });
  const lamps = many(group, exits.length, new THREE.CylinderGeometry(0.03, 0.034, 0.06, 16).rotateX(Math.PI / 2), once('sorter lamp', () => new THREE.MeshBasicMaterial()), (i) => {
    const { x, y, yaw } = exits[i].at;
    return [x + BOARD.x * Math.cos(yaw), y + BOARD.x * Math.sin(yaw), height + BOARD.over + BOARD.high + 0.05];
  });
  lamps.castShadow = false;
  exits.forEach((_, i) => lamps.setColorAt(i, LAMP.free));
  let was = '';
  return (ran, full) => {
    turn(ran);
    const now = full.join();
    if (now === was) return;
    was = now;
    full.forEach((f, i) => lamps.setColorAt(i, f ? LAMP.full : LAMP.free));
    lamps.instanceColor!.needsUpdate = true;
  };
}
