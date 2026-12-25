/** Draws the inspection station: two belts, a hood with a camera over the first, and a paddle over the second that pushes out what is turned down. */
import * as THREE from 'three';
import { legsOf } from '../../../core/site/belts/belt';
import { type InspectionMemory, type InspectionSet, handOf, turnsDown } from '../../../core/site/machines/inspection';
import { stripsAt } from '../../../core/site/machines/inspection/box';
import { ENDS, HOOD, LONG, edgeOf } from '../../../core/site/machines/inspection/size';
import { ROLLER, bearings, bed, between, drive, legs, running, sides } from '../belts/belt';
import { strips } from '../belts/parts/strips';
import type { Draw } from '../drawing';
import { fused } from './cnc/fused';
import { post, stackLight } from './cnc/stack-light';
import { MOUTH, bin } from './inspection/bin';
import { at, hood, panes } from './inspection/hood';
import { light } from './inspection/light';
import { paddle, rail } from './inspection/paddle';
import { frameOf, screen } from './inspection/screen';

const POST = 0.07;

export const drawInspection: Draw<InspectionSet, InspectionMemory> = ({ set: { side, width, height } }) => {
  const group = new THREE.Group(), above = new THREE.Group(), seeThrough = new THREE.Group(), glass = new THREE.Group(), hand = handOf(side);
  const lamps = [at(HOOD.to - 0.07), hand * (edgeOf(width) - 0.09), HOOD.high] as const, parts = [[0, ENDS[0]], ENDS] as const;
  above.position.z = glass.position.z = height;
  group.add(above);
  seeThrough.add(glass);
  above.add(fused(`inspection ${width} ${hand}`, (g) => {
    sides(g, between(at(0), at(LONG), 0), width);
    for (const [from, to] of parts) bed(g, between(at(from) + ROLLER, at(to) - ROLLER, 0), width);
    for (const s of [ROLLER, ENDS[0], LONG - ROLLER]) bearings(g, at(s), width, 0);
    hood(g, width);
    rail(g, width, hand);
    frameOf(g, width, hand);
    post(g, ...lamps, POST);
  }));
  group.add(fused(`inspection feet ${width} ${height} ${hand}`, (g) => {
    legs(g, legsOf(LONG), width, height - 0.12);
    drive(g, at(0.93), width, height);
    bin(g, width, height, hand);
  }));
  const belts = parts.map(([from, to]) => {
    const belt = running(to - from - 2 * ROLLER, width);
    belt.mesh.position.x = at((from + to) / 2);
    above.add(belt.mesh);
    return belt;
  });
  panes(glass, width);
  const lit = light(above, glass, width), pusher = paddle(), shown = screen(width, hand), stack = stackLight(...lamps, POST), curtain = strips(2 * MOUTH - 0.014), mouth = stripsAt(width, hand);
  curtain.mesh.position.set(mouth.x, mouth.y, 0);
  curtain.mesh.rotation.z = mouth.yaw;
  above.add(pusher, shown.group, curtain.mesh, ...stack.lamps);
  return {
    group,
    seeThrough,
    pose(m, time) {
      belts.forEach((b, i) => b.ran(m.ran[i]));
      lit(m.line, m.shot < 0 ? -1 : time - m.shot);
      pusher.position.y = m.paddle.y;
      curtain.pose(m.strips, time);
      shown.show(m.passed, m.turned, m.last);
      stack.show(m.refused || m.full ? 1 : turnsDown(m) ? 2 : m.moving && m.rides.length > 0 ? 0 : 1);
    },
  };
};
