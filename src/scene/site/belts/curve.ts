/** Draws a belt that goes round a corner between bent frames, with guide rails on both sides. */
import * as THREE from 'three';
import { DRIVE } from '../../../core/site/belts/belt';
import { type CurveMemory, legsOn } from '../../../core/site/belts/curve';
import { type CurveSet, bendOf } from '../../../core/site/belts/parts/bend';
import { inner, outer } from '../../../core/site/belts/parts/rails';
import type { Draw } from '../drawing';
import { merged } from '../shapes';
import { ROLLER, bearings, bed, drive, legs, runningOn, sides } from './belt';
import { placed, places, rail } from './parts/guides';

export const drawCurve: Draw<CurveSet, CurveMemory> = ({ set }) => {
  const group = new THREE.Group(), way = bendOf(set), { width, height } = set, { length, turn, radius } = way, hand = Math.sign(turn), bend = [0, length] as const;
  const along = (from: number, to: number, step?: number) => places(way, from, to, bend, step).map(way.at), carries = along(ROLLER, length - ROLLER);
  // In fine pieces, or its ribs would show a bend in each.
  const belt = runningOn(along(ROLLER, length - ROLLER, 0.015), width);
  group.add(belt.mesh);
  sides(group, along(0, length), width);
  bed(group, carries, width);
  for (const s of [ROLLER, length - ROLLER]) bearings(placed(group, way.at(s)), 0, width, 0);
  rail(group, { way, bend, from: 0, to: length, left: hand * inner(width), width, opens: true });
  rail(group, { way, bend, from: 0, to: length, left: -hand * outer(width, radius), width, opens: true });
  for (const at of legsOn(way)) legs(placed(group, at), [0], width, height - 0.12);
  // Its motor is on the outside of the bend.
  const under = way.at(Math.max(length / 2, length - DRIVE.from));
  drive(placed(group, { ...under, z: 0, yaw: under.yaw + (hand < 0 ? Math.PI : 0) }), 0, width, height);
  return { group: merged(group), pose: (m) => belt.ran(m.ran) };
};
