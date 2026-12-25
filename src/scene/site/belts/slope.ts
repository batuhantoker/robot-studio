/** Draws an inclined belt: level at both ends and round its bends, on legs that grow with it, with rails that begin wide open. */
import * as THREE from 'three';
import { type BeltMemory, SIDE, legsOf } from '../../../core/site/belts/belt';
import { RAILS, clearOf, overFloor, wayOf } from '../../../core/site/belts/slope';
import type { Pose } from '../../../core/site/types';
import type { Draw } from '../drawing';
import { PAINT } from '../paints';
import { bar, merged } from '../shapes';
import { ROLLER, bearings, bed, drive, legs, runningOn, sides } from './belt';
import { mirrored, oblong, swept } from './parts/sweep';

/** A point beside the way and over it. */
const beside = ({ x, y, z, tilt = 0 }: Pose, left: number, up: number): [number, number, number] => [x - Math.sin(tilt) * up, y + left, z + Math.cos(tilt) * up];

export const drawSlope: Draw<{ length: number; width: number; height: number; rise: number; speed: number }, BeltMemory> = (it) => {
  const { length, width, height } = it.set, way = wayOf(it), group = new THREE.Group(), [a, b, c, d] = way.bends;
  const steps = (from: number, to: number, n: number) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);
  const along = (from: number, to: number) => [from, ...[...steps(a, b, 8), ...steps(c, d, 8)].filter((s) => s > from + 1e-3 && s < to - 1e-3), to].map(way.at);
  const belt = runningOn(along(ROLLER, way.length - ROLLER), width);
  group.add(belt.mesh);
  sides(group, along(0, way.length), width);
  bed(group, along(ROLLER, way.length - ROLLER), width);
  bearings(group, ROLLER - length / 2, width, height);
  bearings(group, length / 2 - ROLLER, width, height + way.rise);
  for (const x of legsOf(length)) legs(group, [x], width, way.at(overFloor(way, x)).z - 0.115 / Math.cos(way.at(overFloor(way, x)).tilt ?? 0));
  const low = new THREE.Group(), mid = way.at((b + c) / 2);
  low.position.set(mid.x, 0, mid.z);
  low.rotation.y = -way.tilt;
  drive(low, 0, width, 0, mid.z);
  group.add(low);
  // The rails, from where they are wide open.
  const half = clearOf(width) / 2, end = way.length - RAILS.end, flare = RAILS.closed - RAILS.from;
  const rail: Pose[] = [
    ...[0, 0.35, 0.65, 0.85].map((f) => ({ ...way.at(RAILS.from + f * flare), y: flare * (1 - f) ** 1.6, yaw: -(Math.PI / 4) * (1 - f) })),
    ...along(RAILS.closed, end),
  ];
  const bent = oblong(half, 0.042, half + 0.012, RAILS.up), glide = oblong(half - 0.003, 0.05, half, RAILS.up - 0.008);
  const right = rail.map((p) => ({ ...p, y: -p.y, yaw: -p.yaw }));
  for (const [section, m] of [[bent, PAINT.alu()], [glide, PAINT.plastic()]] as const) {
    swept(group, rail, section, m);
    swept(group, right, mirrored(section), m);
  }
  const n = Math.max(2, Math.ceil((end - RAILS.closed) / 0.6) + 1);
  for (const s of steps(RAILS.closed + 0.04, end - 0.06, n - 1)) for (const side of [-1, 1]) {
    const p = way.at(s), out = Math.max(half + 0.026, width / 2 + SIDE + 0.012);
    bar(group, 0.007, PAINT.steel(), beside(p, side * out, -0.075), beside(p, side * out, RAILS.up - 0.012), 10);
    bar(group, 0.007, PAINT.steel(), beside(p, side * (width / 2 + SIDE - 0.01), -0.064), beside(p, side * (out + 0.008), -0.064), 10);
    bar(group, 0.007, PAINT.steel(), beside(p, side * (half + 0.01), 0.063), beside(p, side * (out + 0.008), 0.063), 10);
  }
  return { group: merged(group), pose: (m) => belt.ran(m.ran) };
};
