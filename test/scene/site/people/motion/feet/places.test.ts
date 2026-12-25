/** In quick turns and steps aside the feet come along with the body and keep clear of each other. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import type { PersonMemory } from '@/core/site/people/person';
import { DT, Watched, soles, through, walks } from '../../watch';

const SHOE = [-0.05, 0, 0.06, 0.12, 0.18];

/** The most a foot is turned against the body (rad), the nearest the two shoes get from middle to middle, seen from above (m), and the sharpest change of a knee's speed (m/s). */
function legs(w: Watched): { each: () => void; twisted: number; near: number; sharp: number } {
  const seen = { each: () => {}, twisted: 0, near: 9, sharp: 0 }, was: Record<string, { at: THREE.Vector3; speed?: THREE.Vector3 }> = {};
  const along = (name: string): THREE.Vector3[] => {
    const { position, quaternion } = w.bone(name), ahead = new THREE.Vector3(1, 0, 0).applyQuaternion(quaternion).setZ(0).normalize();
    seen.twisted = Math.max(seen.twisted, Math.abs(Math.atan2(ahead.y, ahead.x)));
    return SHOE.map((x) => position.clone().setZ(0).addScaledVector(ahead, x));
  };
  seen.each = () => {
    const left = along('left foot'), right = along('right foot');
    seen.near = Math.min(seen.near, ...left.flatMap((a) => right.map((b) => a.distanceTo(b))));
    for (const name of ['left shin', 'right shin']) {
      const at = w.joint(name), before = was[name], speed = before && at.clone().sub(before.at).divideScalar(DT);
      if (speed && before.speed) seen.sharp = Math.max(seen.sharp, speed.distanceTo(before.speed));
      was[name] = { at, speed };
    }
  };
  return seen;
}

/** Turns by `by` as fast as people on a stage do: up to 2.8 rad/s, and that within a fifth of a second. */
function spins(by: number): (m: PersonMemory) => void {
  let left = by, rate = 0;
  return (m) => {
    rate = Math.min(rate + 14 * DT, 2.8, Math.sqrt(2 * 14 * left));
    const turn = Math.min(rate * DT, left);
    left -= turn;
    m.at = { ...m.at, yaw: m.at.yaw + turn };
  };
}

it.each([
  ['about on the spot', 1, 0, Math.PI], ['about on the spot, somebody short', 4, 0, Math.PI], ['to the side as they set off', 1, 1.3, Math.PI / 2], ['about as they set off', 2, 0.8, Math.PI],
] as const)('turns people %s, and no foot stays behind', (_, look, speed, by) => {
  const w = new Watched(look).go(1), floor = soles(w), seen = legs(w), turn = spins(by), walk = walks(speed);
  w.go(2, (m) => (walk(m), turn(m)), () => (floor.each(), seen.each()));
  expect(floor.slid).toBeLessThan(0.01);
  expect(floor.hovers).toBe(0);
  expect(seen.twisted).toBeLessThan(1.2);
  expect(seen.near).toBeGreaterThan(0.06);
  // At a brisk walk a knee's speed changes by up to 3.
  expect(seen.sharp).toBeLessThan(3.5);
});

it.each([['give way', 0.12, 0.4], ['step aside', 0.45, 0]] as const)('keeps the shoes clear of each other as people %s', (_, aside, ahead) => {
  const w = new Watched(1), seen = legs(w), walk = walks(ahead ? 1.3 : 0);
  w.go(3, walk);
  for (const side of [1, -1]) {
    w.go(0.6, (m) => {
      walk(m);
      m.at = { x: m.at.x - Math.sin(m.at.yaw) * side * aside * DT, y: m.at.y + Math.cos(m.at.yaw) * side * aside * DT, yaw: m.at.yaw + side * ahead * DT };
    }, seen.each).go(1, walk, seen.each);
  }
  expect(seen.near).toBeGreaterThan(0.06);
  expect(seen.sharp).toBeLessThan(3.5);
});

/** Swerves to the right and back, slower meanwhile, as somebody does who goes round another person. */
function swerves(m: PersonMemory, since: number): void {
  const round = since < 0.9 ? 0.4 : since < 1.6 ? -1.1 : since < 2.2 ? 0.45 : 0;
  walks(since < 1.5 ? 0.65 : 1)(m);
  m.at = { ...m.at, yaw: m.at.yaw + round * DT };
}

it.each([1, 3, 7])('takes no foot of person %i through the other one in a swerve, whichever is ahead', (look) => {
  for (let later = 0; later < 1.1; later += 0.14) {
    const w = new Watched(look).go(2 + later, walks(1)), seen = legs(w), start = w.time;
    let deep = 0;
    w.go(3, (m) => swerves(m, w.time - start), () => {
      seen.each();
      deep = Math.max(deep, through(w));
    });
    expect(deep).toBeLessThan(0.002);
    expect(seen.sharp).toBeLessThan(3.5);
  }
});
