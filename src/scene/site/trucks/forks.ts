/** What a truck lifts with: two forks that go in between the blocks of a pallet, on rollers that swing down as they rise. */
import * as THREE from 'three';
import { TRUCK } from '../../../core/site/trucks/body';
import { PAINT, paint } from '../paints';
import { bar, block, merged, moving, profile } from '../shapes';
import { BACK } from './housing';

/** Of a fork: from the middle, how wide, and from where to where it is high: right under the upper boards of a pallet (m). */
const OFF = 0.186, WIDE = 0.168, LOW = 0.05, TOP = 0.0995;
/** Where the arms of the rollers are hinged, how long these are, and how big the rollers (m). */
const HINGE = { x: 0.53, z: 0.074 }, ARM = 0.17, ROLLER = 0.038;

export interface Forks {
  group: THREE.Group;
  lift(up: number): void;
}

export function drawForks(): Forks {
  const group = moving(new THREE.Group()), steel = paint('#454b52', 0.42, 0.45), dark = PAINT.trim(), tip = TRUCK.long / 2, arms: THREE.Group[] = [];
  for (const s of [-1, 1]) {
    profile(group, [[BACK - 0.02, LOW], [tip - 0.05, LOW], [tip, LOW + 0.016], [tip, TOP - 0.012], [tip - 0.07, TOP], [BACK - 0.02, TOP]], WIDE, steel, s * OFF);
    const arm = moving(new THREE.Group());
    arm.position.set(HINGE.x, s * OFF, HINGE.z);
    for (const side of [-1, 1]) block(arm, [ARM + 0.02, 0.008, 0.026], dark, ARM / 2, side * 0.052, -0.013);
    bar(arm, ROLLER, paint('#d9c08a', 0.6), [ARM, -0.045, 0], [ARM, 0.045, 0], 24);
    group.add(merged(arm));
    arms.push(arm);
  }
  // The heel that joins them, and the bars that keep the load off the hood.
  block(group, [0.05, 2 * OFF + WIDE, 0.12], steel, BACK - 0.005, 0, LOW);
  for (const y of [-0.27, -0.135, 0, 0.135, 0.27]) block(group, [0.014, 0.022, 0.72], dark, BACK + 0.008, y, 0.13);
  for (const z of [0.4, 0.84]) block(group, [0.016, 0.562, 0.03], dark, BACK + 0.006, 0, z);
  merged(group);
  return {
    group,
    lift(up) {
      group.position.z = up;
      // The rollers stay on the floor.
      for (const arm of arms) arm.rotation.y = Math.asin(Math.min(1, (HINGE.z + up - ROLLER) / ARM));
    },
  };
}
