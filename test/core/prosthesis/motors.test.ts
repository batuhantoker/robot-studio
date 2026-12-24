import { describe, expect, it } from 'vitest';
import { couple, gripMotors, jointsFor, motorMap, motorsOf, onLinkage, openMotors, type Prosthesis } from '@/core/prosthesis/motors';

const PIP = { scale: 1.05851325, offset: 0.72349796 };
const finger: Prosthesis = {
  side: 'right',
  control: 'myoelectric',
  motors: [{ name: 'index', label: 'Index', range: [0, 1.74], home: 0.2, joints: [{ joint: 'mcp' }, { joint: 'pip', ...PIP }] }],
};
const joints: { name: string; limits: [number, number] }[] = [
  { name: 'wrist', limits: [-1, 1] }, { name: 'mcp', limits: [0, 1.74] }, { name: 'pip', limits: [0.766, 2.61] },
];

// A SoftHand 2 in miniature: closure moves both fingers alike, the slide closes one as the other opens.
const twoMotor: Prosthesis = {
  side: 'right',
  control: 'myoelectric',
  motors: [
    { name: 'synergy', label: 'Hand closure', range: [0, 1], home: 0.1, joints: [{ joint: 'thumb', scale: 0.8 }, { joint: 'middle', scale: 0.8 }, { joint: 'little', scale: 0.8 }] },
    { name: 'slide', label: 'Second synergy', range: [-1, 1], home: 0, joints: [{ joint: 'little', scale: 0.4 }, { joint: 'thumb', scale: -0.4 }] },
  ],
  grips: [
    { name: 'open', label: 'Open', motors: { synergy: 0.1, slide: 0 } },
    { name: 'pinch', label: 'Pinch', motors: { synergy: 0.3, slide: -0.6 } },
  ],
};
const digits: { name: string; limits: [number, number] }[] = [{ name: 'thumb', limits: [0, 0.8] }, { name: 'middle', limits: [0, 0.8] }, { name: 'little', limits: [0, 0.8] }];

describe('prosthesis motors', () => {
  it('drives the follower through the linkage and leaves other joints alone', () => {
    const map = motorMap(finger, joints);
    const q = jointsFor(map, [1], [0.3, 0, 0]);
    expect(q[0]).toBe(0.3);
    expect(q[1]).toBe(1);
    expect(q[2]).toBeCloseTo(PIP.scale + PIP.offset, 12);
    expect(motorsOf(map, q)[0]).toBeCloseTo(1, 9);
    expect(onLinkage(map, q)).toBe(true);
    expect(onLinkage(map, [0.3, 1, 0.9])).toBe(false);
  });

  it('lets the lead joint define the motor when a pose is off the linkage', () => {
    const map = motorMap(finger, joints);
    // A joint-by-joint motion bends the PIP on its own; the MCP still says where the motor is.
    expect(motorsOf(map, [0, 1, 0.9])[0]).toBeCloseTo(1, 2);
    expect(couple(map, [0, 1, 0.9])[2]).toBeCloseTo(PIP.offset + PIP.scale, 2);
  });

  it('clamps the motor to its range and each joint to its limits', () => {
    const map = motorMap(finger, joints);
    const [, mcp, pip] = jointsFor(map, [5], [0, 0, 0]);
    expect(mcp).toBe(1.74);
    expect(pip).toBeCloseTo(PIP.offset + PIP.scale * 1.74, 12);
    // At motor 0 the four-bar fit sits just under the PIP stop.
    expect(jointsFor(map, [0], [0, 0, 0])[2]).toBe(0.766);
  });

  it('rejects a motor that names a missing joint', () => {
    expect(() => motorMap(finger, joints.slice(1, 2))).toThrow(/no joint pip/);
  });

  it('sums two motors on a shared joint and reads both back, even with one joint at its stop', () => {
    const map = motorMap(twoMotor, digits);
    const q = jointsFor(map, [0.5, 0.5], [0, 0, 0]);
    expect(q[0]).toBeCloseTo(0.8 * 0.5 - 0.4 * 0.5, 12);
    expect(q[2]).toBeCloseTo(0.8 * 0.5 + 0.4 * 0.5, 12);
    const back = motorsOf(map, q);
    expect(back[0]).toBeCloseTo(0.5, 6);
    expect(back[1]).toBeCloseTo(0.5, 6);
    // Little hits its stop (0.8): thumb and middle still tell both motors apart.
    const stopped = jointsFor(map, [0.8, 0.6], [0, 0, 0]);
    expect(stopped[2]).toBe(0.8);
    expect(motorsOf(map, stopped)[0]).toBeCloseTo(0.8, 6);
    expect(motorsOf(map, stopped)[1]).toBeCloseTo(0.6, 6);
    expect(couple(map, stopped)).toEqual(stopped.map((v) => expect.closeTo(v, 9)));
  });

  it('opens from the hand\'s own open grip, and reads a grip back through the linkage', () => {
    const map = motorMap(twoMotor, digits);
    expect(openMotors(map)).toEqual([0.1, 0]);
    const q = jointsFor(map, gripMotors(map, twoMotor.grips![1], openMotors(map)), [0, 0, 0]);
    expect(motorsOf(map, q)[0]).toBeCloseTo(0.3, 6);
    expect(motorsOf(map, q)[1]).toBeCloseTo(-0.6, 6);
    expect(gripMotors(map, { name: 'x', label: 'X', motors: { slide: 5 } }, [0.2, 0])).toEqual([0.2, 1]);
    // The pinch puts the little finger right on its open stop; the fit still recovers both motors.
    expect(q[2]).toBeCloseTo(0, 12);
  });
});
