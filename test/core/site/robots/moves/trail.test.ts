/** The way an arm was led by hand, and the way back along it. */
import { expect, it } from 'vitest';
import { Trail } from '@/core/site/robots/moves/trail';
import { armAt } from '../../../../support/site/arms';

const arm = armAt({ x: 0, y: 0, yaw: 0 }), home = arm.ready, on = (d: number) => home.map((v, k) => v + (k ? 0 : d)), here = { out: [home], lean: 0 };

it('keeps no more than it needs: what is near counts once, and a loop is cut off', () => {
  const trail = new Trail(here), first = () => trail.stops.map(({ out: [q] }) => +(q[0] - home[0]).toFixed(2));
  for (let d = 0.02; d <= 1; d += 0.02) trail.goes(on(d));
  expect(first().at(-1)).toBe(0);
  expect(trail.stops.at(-1)).toBe(here);
  expect(first().length).toBeLessThanOrEqual(11);
  expect(first()).toEqual([...first()].sort((a, b) => b - a));
  // Back to near the beginning: all that is left is the way there.
  for (let d = 1; d >= 0.1; d -= 0.1) trail.goes(on(d));
  expect(first()).toEqual([0]);
});

it('leads from where the arm is back through all of it, from rest to rest', () => {
  const trail = new Trail(here);
  for (let d = 0.1; d <= 1; d += 0.1) trail.goes(on(d));
  for (let d = 0.1; d <= 1; d += 0.1) trail.goes(on(1).map((v, k) => v + (k === 1 ? d : 0)));
  const end = on(1).map((v, k) => v + (k === 1 ? 1 : 0)), leg = trail.back(arm, end, here);
  expect(leg.at(0)).toEqual(end);
  expect(leg.at(leg.time)).toEqual(home);
  // Round the corner, not across it.
  const poses = Array.from({ length: 200 }, (_, i) => leg.at((leg.time * i) / 199));
  expect(poses.every((q) => q[0] - home[0] > 0.85 || q[1] - home[1] < 0.15)).toBe(true);
});
