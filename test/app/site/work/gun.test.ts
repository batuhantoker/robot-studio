/** A spot gun at work on the stage: how far it is shut, and where its sparks are. */
import * as THREE from 'three';
import { describe, expect, it, vi } from 'vitest';
import { Gun } from '@/app/site/work/gun';
import type { Hand } from '@/app/site/work/hand';
import { applyTransform } from '@/core/math/linear/transform';
import { SPOT } from '@/core/robot/effectors/spot';
import { endOf } from '@/core/site/robots/arm/upright';
import { bigArm } from '../../../support/site/car/big';

const OPEN = 0.06;

function gun() {
  const arm = bigArm({ x: 2, y: 1, yaw: 0.5 }, 0.4), among = new THREE.Group(), glow = new THREE.Group(), set = vi.fn(), run = { label: 'Weld', lays: { look: 'weld', wide: 0.01, within: OPEN, after: 1.1 }, glow, set };
  return { arm, among, glow, set, is: new Gun({ arm, rig: { run } } as unknown as Pick<Hand, 'arm' | 'rig'>, among) };
}

describe('a spot gun', () => {
  it('is as far shut as the robot has it', () => {
    const { is, set, among } = gun();
    for (const gap of [OPEN, OPEN / 2, 0]) is.goesOn(3, { gap, flash: null });
    expect(set.mock.calls).toEqual([[0, 0, 0], [0.5, 0, 0], [1, 0, 0]]);
    expect(among.children).toEqual([]);
  });

  it('leaves its sparks where they were made, for as long as they fly', () => {
    const { arm, is, set, among, glow } = gun(), flash = { q: arm.ready, since: 10 }, tip = applyTransform(arm.base, endOf(arm, arm.ready).p);
    is.goesOn(10.05, { gap: 0, flash });
    expect(set).toHaveBeenLastCalledWith(1, expect.closeTo(SPOT.shuts + 0.05, 9), 0);
    expect(among.children).toEqual([glow]);
    glow.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(tip[i], 9));
    // Its y goes along the tool, which points down when the arm is ready.
    expect(new THREE.Vector3(0, 1, 0).applyQuaternion(glow.quaternion).z).toBeCloseTo(-1, 3);
    is.goesOn(11, { gap: OPEN, flash });
    expect([set.mock.lastCall![0], among.children.length]).toEqual([0, 1]);
    glow.position.toArray().forEach((v, i) => expect(v).toBeCloseTo(tip[i], 9));
    is.goesOn(11.2, { gap: OPEN, flash });
    expect([set.mock.lastCall, among.children]).toEqual([[0, 0, 0], []]);
  });

  it('goes to the next spot with them', () => {
    const { arm, is, glow } = gun(), next = [...arm.ready];
    next[0] += 0.3;
    is.goesOn(1, { gap: 0, flash: { q: arm.ready, since: 1 } });
    const was = glow.position.clone();
    is.goesOn(1.9, { gap: 0, flash: { q: next, since: 1.9 } });
    expect(glow.position.distanceTo(was)).toBeGreaterThan(0.1);
  });

  it('doesn’t take them from somebody who steers it', () => {
    const { arm, is, glow, among } = gun(), other = new THREE.Group();
    is.goesOn(1, { gap: 0, flash: { q: arm.ready, since: 1 } });
    is.stops();
    expect(among.children).toEqual([]);
    other.add(glow);
    is.stops();
    expect(other.children).toEqual([glow]);
  });
});
