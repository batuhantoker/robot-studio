/**
 * A warehouse aisle: pallet racking on the two far sides and two mobile robots shuttling totes along
 * painted lanes, turning in place at each end.
 */
import * as THREE from 'three';
import { YELLOW, block, floorStrip, hazardTexture, loosePart, paint, seeded, tapeMaterial } from '../kit';
import type { Scenery, Stance } from '../setting';
import { amr, openTote, shuttle } from './mobile-robot';
import { racking } from './racking';

/** A packing table whose top is at `hand`, its near edge `front` ahead of a standing robot, with totes to pick from. */
function station(parent: THREE.Object3D, s: number, hand: number, front: number): void {
  const depth = 0.62 * s, width = 1.15 * s, t = 0.03 * s;
  const frame = paint('#59626e', 0.45, 0.5);
  const cx = front + depth / 2;
  block(parent, depth, width, t, paint('#d9dde2', 0.35, 0.2), cx, 0, hand - t);
  block(parent, depth * 0.9, width * 0.94, 0.015 * s, frame, cx, 0, 0.18 * s);
  for (const [x, y] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    block(parent, 0.035 * s, 0.035 * s, hand - t, frame, cx + x * (depth / 2 - 0.03 * s), y * (width / 2 - 0.03 * s));
  }
  // One tote at the far left end keeps the rest of the top free to work on; spares wait on the shelf below.
  openTote(parent, s, '#59626e', front + depth - 0.18 * s, width / 2 - 0.23 * s, hand, Math.PI / 2);
  openTote(parent, s, '#2f6fd0', cx, -0.27 * s, 0.195 * s, Math.PI / 2);
  openTote(parent, s, '#2f6fd0', cx, 0.27 * s, 0.195 * s, Math.PI / 2);
  // Cartons waiting to be packed, on the free part of the top.
  loosePart(parent, s, 'carton', '#c39a6b', front + 0.16 * s, -0.3 * s, hand, 0.2);
  loosePart(parent, s, 'carton', '#c39a6b', front + 0.2 * s, -0.02 * s, hand, -0.1);
}

export function buildWarehouse(s: number, _drop = 0, stance?: Stance): Scenery {
  const group = new THREE.Group();
  const rand = seeded(11);

  // Back run along +y and a side run along -x, leaving a cross aisle at the corner.
  const back = racking(s, 3, rand);
  back.position.set(-2.95 * s, 2.3 * s, 0);
  const side = racking(s, 2, rand);
  side.rotation.z = Math.PI / 2;
  side.position.set(-2.95 * s, -1.5 * s, 0);
  group.add(back, side);

  const line = paint(YELLOW, 0.7, 0, { polygonOffset: true, polygonOffsetFactor: -4 });
  const lw = 0.035 * s;
  const laneA = { y: 1.68 * s, x0: -2.3 * s, x1: 2.3 * s };
  const laneB = { x: -2.32 * s, y0: -1.45 * s, y1: 0.8 * s };
  for (const o of [-1, 1]) {
    floorStrip(group, line, laneA.x0 - 0.5 * s, laneA.y + o * 0.32 * s, laneA.x1 + 0.5 * s, laneA.y + o * 0.32 * s, lw);
    floorStrip(group, line, laneB.x + o * 0.32 * s, laneB.y0 - 0.5 * s, laneB.x + o * 0.32 * s, Math.min(laneB.y1 + 0.5 * s, laneA.y - 0.36 * s), lw);
  }
  const hatch = tapeMaterial(hazardTexture());
  floorStrip(group, hatch, laneA.x1 + 0.2 * s, laneA.y - 0.28 * s, laneA.x1 + 0.2 * s, laneA.y + 0.28 * s, 0.1 * s);
  floorStrip(group, hatch, laneB.x - 0.28 * s, laneB.y0 - 0.2 * s, laneB.x + 0.28 * s, laneB.y0 - 0.2 * s, 0.1 * s);

  const a = amr(s, '#2f6fd0'), b = amr(s, '#e0782e');
  group.add(a.group, b.group);
  // A standing robot picks at a station in front of it; a bolted arm works the floor around it.
  if (stance?.standing) station(group, s, stance.hand, stance.front ?? 0.3 * s);
  else for (const [x, y, yaw] of [[0.55, -0.42, 0.3], [0.62, 0.36, -0.2]]) loosePart(group, s, 'carton', '#c39a6b', x * s, y * s, 0, yaw);

  return {
    group,
    pose(t) {
      const ra = shuttle(t, laneA.x1 - laneA.x0, 0.42 * s, 1.6, 1.4);
      a.pose(laneA.x0 + ra.along, laneA.y, ra.heading, t, ra.state);
      const rb = shuttle(t + 3.1, laneB.y1 - laneB.y0, 0.36 * s, 2.2, 1.4);
      b.pose(laneB.x, laneB.y0 + rb.along, Math.PI / 2 + rb.heading, t, rb.state);
    },
  };
}
