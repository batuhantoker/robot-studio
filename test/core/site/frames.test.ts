import { expect, it } from 'vitest';
import { rng } from '@/core/math/random/rng';
import { across, into, out } from '@/core/site/frames';

it('takes points from one frame straight into another, to the last digit as by way of the stage', () => {
  const next = rng(4), v = () => 20 * next() - 10, spot = () => ({ x: v(), y: v(), yaw: v() });
  for (let i = 0; i < 200; i++) {
    const [from, to, p] = [spot(), spot(), spot()], { x, y } = into(to, out(from, p));
    expect(across(from, to)(p)).toEqual({ x, y });
  }
});
