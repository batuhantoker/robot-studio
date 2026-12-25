/** A pose comes from the memory: the same moment looks the same, and any moment can be the first. */
import * as THREE from 'three';
import { expect, it } from 'vitest';
import { type PersonMemory, standing } from '@/core/site/people/person';
import { LOOKS } from '@/scene/site/people/looks';
import { mover } from '@/scene/site/people/motion/mover';
import { Rig } from '@/scene/site/people/motion/rig';
import { DT, Watched, walks } from '../watch';

const someone = () => {
  const rig = new Rig(LOOKS[0].body);
  return { rig, move: mover(rig, 0) };
};
const stood = (rig: Rig): number[] => rig.bones.flatMap((b) => [...b.position.toArray(), ...b.quaternion.toArray()]);
const LATER: PersonMemory = { at: { x: 2, y: 1, yaw: 0.4 }, walked: 7.3, speed: 1.2, does: 'walks', since: 3, hands: [0.33, 0, 1], apart: 0.4 };

it('is the same for the same moment, however often it is asked for', () => {
  const { rig, move } = someone(), m = standing();
  for (let i = 0; i < 90; i++) {
    walks(1.2)(m);
    move(m, i * DT);
  }
  const once = stood(rig);
  move(m, 89 * DT);
  expect(stood(rig)).toEqual(once);
});

it('can begin at any moment, go back, and change while time stands still', () => {
  const first = someone();
  first.move(LATER, 4);
  const wanted = stood(first.rig), { rig, move } = someone();
  move(standing(), 9);
  move(LATER, 4);
  expect(stood(rig)).toEqual(wanted);
  move(standing(), 4);
  move(LATER, 4);
  expect(stood(rig)).toEqual(wanted);
  // A gap in time is a new beginning too.
  move(standing(), 0);
  move(LATER, 4);
  expect(stood(rig)).toEqual(wanted);
});

it.each([0.6, 1, 1.4])('goes on without a jump from standing to %d m/s and back, over something in the hands and out of a turn', (speed) => {
  const w = new Watched(1), was = new Map<string, THREE.Vector3>(), fast = { feet: 0, hands: 0, body: 0 };
  const each = () => {
    for (const { name } of w.mesh.skeleton.bones) {
      const now = w.joint(name), before = was.get(name), part = /thigh|shin|foot|toes|knee/.test(name) ? 'feet' : /left|right/.test(name) ? 'hands' : 'body';
      if (before) fast[part] = Math.max(fast[part], now.distanceTo(before) / DT);
      was.set(name, now);
    }
  };
  w.go(1, () => {}, each).go(3, walks(speed), each).go(2, walks(0), each).go(1, (m) => (m.at = { ...m.at, yaw: m.at.yaw + 2 * DT }), each);
  w.m.hands = [0.5, 0, 0.98];
  w.go(1, () => {}, each);
  w.m.hands = null;
  w.go(0.2, () => {}, each).go(1.35, walks(speed), each).go(1, walks(0), each);
  // The foot in the air is the fastest: it goes about three times as fast as the body, and closes up quickly when that stands.
  expect(fast.feet).toBeLessThan(2.2 + 1.8 * speed);
  expect(fast.hands).toBeLessThan(3.5);
  expect(fast.body).toBeLessThan(1.3);
});

it('breathes and shifts its weight as it stands, and never fidgets', () => {
  const w = new Watched(1).go(0.5), names = ['chest', 'head', 'left hand', 'hips'], from = names.map((n) => w.joint(n)), was = from.map((v) => v.clone());
  const least: number[] = [];
  let fast = 0, still = names.map(() => 0);
  for (let s = 0; s < 20; s++) {
    still = names.map(() => 0);
    w.go(2, () => {}, () => names.forEach((n, i) => {
      const now = w.joint(n);
      still[i] = Math.max(still[i], now.distanceTo(from[i]));
      fast = Math.max(fast, now.distanceTo(was[i]) / DT);
      was[i].copy(now);
    }));
    names.forEach((n, i) => from[i].copy(w.joint(n)));
    least.push(Math.max(...still));
  }
  expect(Math.min(...least)).toBeGreaterThan(0.001);
  expect(fast).toBeLessThan(0.15);
});

it('stands on a leg that is straight', () => {
  const w = new Watched(1);
  let bent = 0, n = 0;
  w.go(20, () => {}, () => {
    bent += Math.min(w.bent('left thigh', 'left shin', 'left foot'), w.bent('right thigh', 'right shin', 'right foot'));
    n++;
  });
  expect(bent / n).toBeLessThan(8);
});
