import { describe, expect, it } from 'vitest';
import { armSeat, plateUnder } from '@/core/build/mount';
import type { ArmPart, BasePart, Seat } from '@/core/build/parts/types';
import type { Place } from '@/core/build/recipe';
import { type Mat3, column, det3, matVec, transpose } from '@/core/math/linear/mat3';
import { type Quat, type Transform, applyTransform, compose, identityTransform, quatToMat } from '@/core/math/linear/transform';
import { type Vec3, add, maxAbsDiff, sub } from '@/core/math/linear/vec';

const LEVEL: Quat = [1, 0, 0, 0];
const MIDDLE: Place = { x: 0, y: 0, yaw: 0 };
/** Quarter turns about x and z, and one turn about no axis in particular. */
const ON_ITS_SIDE: Quat = [Math.SQRT1_2, Math.SQRT1_2, 0, 0], FACING_LEFT: Quat = [Math.SQRT1_2, 0, 0, Math.SQRT1_2], ODD: Quat = [0.5, -0.1, 0.7, 0.4];

const seat = (pos: Vec3 = [0, 0, 0], quat: Quat = LEVEL): Seat => ({ body: 'b', pos, quat });
const seated = (deck: Seat, foot: Seat, at: Place = MIDDLE): Transform => armSeat({ id: 'base', deck, rating: null } as unknown as BasePart, { id: 'arm', foot, rating: null } as unknown as ArmPart, at);
/** The arm's foot in the frame of the deck, once the arm is seated. */
function footOnDeck(deck: Seat, foot: Seat, at: Place): { p: Vec3; ahead: Vec3; up: Vec3 } {
  const T = compose(seated(deck, foot, at), { R: quatToMat(foot.quat), p: foot.pos }), back = transpose(quatToMat(deck.quat));
  return { p: matVec(back, sub(T.p, deck.pos)), ahead: matVec(back, column(T.R, 0)), up: matVec(back, column(T.R, 2)) };
}
const close = (a: ArrayLike<number>, b: ArrayLike<number>) => expect(maxAbsDiff(a, b)).toBeLessThan(1e-12);

describe('seating an arm on a base', () => {
  it('does nothing when both frames are plain and it stands in the middle', () => {
    const T = seated(seat(), seat());
    close(T.R, identityTransform().R);
    close(T.p, [0, 0, 0]);
  });

  it('puts the foot, not the origin of the arm, on the deck', () => {
    // The foot is 0.3 m under the arm's origin, the deck 0.4 m over the base's.
    close(seated(seat([0.1, 0, 0.4]), seat([0, 0, -0.3])).p, [0.1, 0, 0.7]);
  });

  it('shifts it ahead and to the left, and turns it to the left', () => {
    const T = seated(seat([0, 0, 0.4]), seat(), { x: 0.2, y: 0.1, yaw: Math.PI / 2 });
    close(T.p, [0.2, 0.1, 0.4]);
    // What it would do ahead it now does to the left.
    close(applyTransform(T, [0.5, 0, 0]), [0.2, 0.6, 0.4]);
  });

  it('goes by the deck, however the frames of the two models are turned', () => {
    const at = { x: 0.12, y: -0.07, yaw: 0.6 };
    for (const deck of [seat([0.1, 0.02, 0.3], ON_ITS_SIDE), seat([-0.1, 0, 0.2], FACING_LEFT), seat([0.3, 0.2, 0.1], ODD)]) {
      for (const foot of [seat(), seat([0, 0.05, -0.2], FACING_LEFT), seat([0.1, 0.2, 0.3], ODD)]) {
        const { p, ahead, up } = footOnDeck(deck, foot, at);
        close(p, [0.12, -0.07, 0]);
        close(ahead, [Math.cos(0.6), Math.sin(0.6), 0]);
        close(up, [0, 0, 1]);
      }
    }
  });

  it('faces ahead when it is not turned', () => {
    const { ahead } = footOnDeck(seat([0, 0, 0.3], ODD), seat([0, 0, 0.1], ON_ITS_SIDE), MIDDLE);
    close(ahead, [1, 0, 0]);
  });

  it('is a rigid move: nothing stretched or mirrored', () => {
    const T = seated(seat([0.3, 0.2, 0.1], ODD), seat([0.1, 0.2, 0.3], FACING_LEFT), { x: 1, y: 2, yaw: 3 });
    expect(det3(T.R as Mat3)).toBeCloseTo(1, 12);
    const [a, b]: Vec3[] = [[0.1, 0.4, -0.2], [1, 0, 0.5]];
    const moved = sub(applyTransform(T, add(a, b)), applyTransform(T, a));
    expect(Math.hypot(...moved)).toBeCloseTo(Math.hypot(...b), 12);
  });
});

describe('the plate across a deck’s rails', () => {
  const plate = (deck: object, at = MIDDLE, radius = 0.1) => plateUnder(
    { id: 'base', deck: { ...seat([0, 0, 0.4]), size: [0.6, 0.3], ...deck }, rating: null } as unknown as BasePart, { id: 'arm', foot: { ...seat(), radius }, rating: null } as unknown as ArmPart, at);

  it('is only for rails', () => expect(plate({})).toBeNull());

  it('lies under the foot, from rail to rail, level with them', () => {
    const { at, half } = plate({ rails: true }, { x: 0.1, y: 0.05, yaw: 1 })!;
    close(half, [0.13, 0.15, 0.003]);
    // It stays square to the rails, however the arm is turned.
    close(at.R, identityTransform().R);
    close(at.p.slice(0, 2), [0.1, 0]);
    expect(Math.abs(at.p[2] + half[2] - 0.4)).toBeLessThan(1e-3);
  });

  it('ends where the deck does', () => {
    const { at, half } = plate({ rails: true, middle: [-0.2, 0.02] }, MIDDLE)!;
    // The deck ends 0.1 m ahead of the foot's middle.
    close(half, [0.115, 0.15, 0.003]);
    close(at.p.slice(0, 2), [-0.015, 0.02]);
    expect(plate({ rails: true }, { x: 0.5, y: 0, yaw: 0 })).toBeNull();
  });
});
