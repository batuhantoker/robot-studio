/** Before a part, behind it, or on a way through it. */
import { describe, expect, it } from 'vitest';
import { matVec } from '@/core/math/linear/mat3';
import { applyTransform } from '@/core/math/linear/transform';
import { type Vec3, add, scale } from '@/core/math/linear/vec';
import { aimed } from '@/core/site/robots/arm/aim';
import type { Leg } from '@/core/site/robots/arm/types';
import { facing } from '@/core/site/robots/arm/upright';
import { Side } from '@/core/site/robots/cover/side';
import { finishOf } from '@/core/site/surface/finishes';
import { patchOf } from '@/core/site/surface/patch';
import { armAt } from '../../../../support/site/arms';

const C = Math.SQRT1_2, SAND = finishOf({ does: 'sand', wide: 0.067 }), arm = armAt({ x: 0, y: 0, yaw: 0 });
/** Leaning back by 45° before an arm that looks along x, so far off and so high up. */
const patch = (high: number) => patchOf('panel', 0.5, 0.3, { R: [0, C, -C, -1, 0, 0, 0, C, C], p: [0, 0, high] }), sideOf = (far: number, high: number) => new Side(arm, patch(high), { x: far, y: 0, yaw: 0 }, SAND);
const side = sideOf(0.65, 0.3), { p, n } = patch(0.3).at(0.5, 0.5), at = applyTransform(side.to, p), out = matVec(side.to.R, n), on = aimed(arm, at, scale(out, -1), 0, facing(arm, arm.ready, at), arm.ready)!;
const off = (d: number, along = 0) => aimed(arm, add(add(at, scale(out, d)), [0, along, 0] as Vec3), scale(out, -1), 0, on, arm.ready)!;
/** The tool goes straight from so far off to the next. */
const way = (...far: number[]): Leg => {
  const poses = far.slice(1).flatMap((b, k) => Array.from({ length: 21 }, (_, i) => off(far[k] + (i / 20) * (b - far[k]))));
  return { time: 1, at: (t) => [...poses[Math.round((poses.length - 1) * t)]] };
};

describe('a tool and a part', () => {
  it('is before it, on it, beside it, or behind it however far', () => {
    expect([0.1, 0, -0.05, -0.1].map((d) => side.isBefore(off(d)))).toEqual([true, true, false, false]);
    expect(side.isBefore(off(-0.1, 0.4))).toBe(true);
    // The same pose half a metre behind another part.
    expect(sideOf(0.65 - 0.5 * C, 0.3 + 0.5 * C).isBefore(on)).toBe(false);
  });

  it('may come out from behind it, and never goes through', () => {
    expect([way(0.1, 0), way(-0.1, 0.1), way(0.1, -0.1), way(-0.1, -0.05), way(0.1, -0.05, 0.1)].map(side.isOutside)).toEqual([true, true, false, false, false]);
    // It comes from far behind that other part to right before it.
    const near = sideOf(0.65 - 0.4 * C, 0.3 + 0.4 * C);
    expect(near.isOutside(way(0, 0.1))).toBe(false);
  });
});
