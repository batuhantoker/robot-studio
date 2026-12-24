/** A team of spec robots: which two meet, and where each one's shapes stand. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Transform, applyTransform, compose, identityTransform, quatToMat } from '@/core/math/linear/transform';
import type { Vec3 } from '@/core/math/linear/vec';
import { rng, uniform } from '@/core/math/random/rng';
import { TeamChecker } from '@/physics/collision/team';
import { arrays } from '@/physics/runtime/arrays';
import { presetSpec } from '../../../support/fixtures';
import { withEffector } from '../../../support/robots';
import { type Robot, anyPose, anyTurn, anyYaw, pairs, robot, spot, stand, studio } from './robots';

describe('a team of spec robots', () => {
  let arm: Robot, small: Robot;
  beforeAll(async () => {
    [arm, small] = [await robot(studio('panda')), await robot(presetSpec('spatial_3link'))];
  });
  afterAll(() => [arm, small].forEach((m) => m.checker.dispose()));
  // A checker only lends its pose while `place` runs, so one can stand in for several robots of a kind.
  const team = (n: number, m = arm) => new TeamChecker(Array.from({ length: n }, () => m));

  it('names only the two that meet, the lower one first', () => {
    const t = new TeamChecker([small, arm, small]);
    t.place(0, small.home, spot(0));
    t.place(1, arm.home, spot(0, 5));
    t.place(2, small.home, spot(0.02));
    expect(t.touching()).toEqual([expect.objectContaining({ a: 0, b: 2 })]);
    t.place(2, small.home, spot(0.02, 10));
    expect(t.touching()).toEqual([]);
    t.place(0, small.home, spot(0.02, 5));
    expect(t.touching()).toEqual([expect.objectContaining({ a: 0, b: 1 })]);
    t.dispose();
  });

  it('leaves a robot that is folded into itself to its own checker', () => {
    const next = rng(2), t = team(2);
    let folded = 0;
    for (let i = 0; i < 400 && folded < 20; i++) {
      const q = anyPose(arm, next);
      if (!arm.checker.hit(q)) continue;
      folded++;
      t.place(0, q, spot(0));
      t.place(1, q, spot(5));
      expect(t.touching()).toEqual([]);
    }
    expect(folded).toBe(20);
    t.dispose();
  });

  /** The corners of each shape as the model has them. */
  const corners = (t: TeamChecker): Vec3[][] => {
    const { model, data } = t['handle'], m = arrays(model), { geom_xpos: p, geom_xmat: R } = data as unknown as { geom_xpos: Float64Array; geom_xmat: Float64Array };
    return Array.from(m.geom_dataid, (mesh, g) => {
      const at: Transform = { R: [...R.slice(9 * g, 9 * g + 9)] as Transform['R'], p: [...p.slice(3 * g, 3 * g + 3)] as Vec3 };
      return Array.from({ length: m.mesh_vertnum[mesh] }, (_, i) => 3 * (m.mesh_vertadr[mesh] + i)).map((v) => applyTransform(at, [m.mesh_vert[v], m.mesh_vert[v + 1], m.mesh_vert[v + 2]]));
    });
  };
  const furthest = (a: Vec3[], b: Vec3[]) => Math.max(...a.map((v, i) => Math.hypot(v[0] - b[i][0], v[1] - b[i][1], v[2] - b[i][2])));

  it('puts every shape where its own robot has it, turned, tilted and lifted along', () => {
    const next = rng(6), robots = [arm, small, arm], t = new TeamChecker(robots);
    const stands = robots.map(() => stand([uniform(next, -2, 2), uniform(next, -2, 2), uniform(next, -1, 1)], anyTurn(next)));
    const poses = robots.map((r) => anyPose(r, next));
    robots.forEach((_, r) => t.place(r, poses[r], stands[r].at));
    t.touching();
    const placed = corners(t);
    expect([0, 1, 2].map((r) => t['owner'].filter((o) => o === r).length)).toEqual(robots.map((r) => r.shapes.length));
    robots.forEach((r, i) => {
      const { xpos, xquat } = r.checker.frames(poses[i]);
      t['owner'].forEach((o, g) => {
        if (o !== i) return;
        const { body, on, points } = t['shapes'][g], link: Transform = { R: quatToMat(xquat.slice(4 * body, 4 * body + 4)), p: [...xpos.slice(3 * body, 3 * body + 3)] as Vec3 };
        const at = compose(compose(stands[i].at, link), on?.() ?? identityTransform());
        const own = Array.from({ length: points.length / 3 }, (_, k) => applyTransform(at, [points[3 * k], points[3 * k + 1], points[3 * k + 2]]));
        expect(furthest(placed[g], own)).toBeLessThan(2e-6);
      });
    });
    t.dispose();
  });

  it('has the jaws of each robot where that one holds them', async () => {
    const pair = [await robot(withEffector('parallel')), await robot(withEffector('parallel'))], t = new TeamChecker(pair);
    const look = () => {
      pair.forEach((r, i) => t.place(i, r.home, spot(5 * i)));
      t.touching();
      return corners(t);
    };
    pair.forEach((r) => r.open!(0.01));
    const shut = look();
    pair[0].open!(0.05);
    look().forEach((now, g) => {
      // Each jaw gives half the opening, and nothing else moves.
      const moves = t['owner'][g] === 0 && !!t['shapes'][g].on;
      expect(furthest(now, shut[g])).toBeCloseTo(moves ? 0.02 : 0, 6);
    });
    expect(t['shapes'].filter((s) => s.on).length).toBeGreaterThanOrEqual(4);
    t.dispose();
    pair.forEach((r) => r.checker.dispose());
  });

  it('stands one that is on its feet on its lowest point, turned as it is, whatever height it comes with', () => {
    const next = rng(8), t = team(2);
    const lowest = (r: number) => Math.min(...corners(t).filter((_, g) => t['owner'][g] === r).flat().map((v) => v[2]));
    for (const z of [0, 0.3, -0.2]) {
      const q = anyPose(arm, next), turn = anyYaw(next);
      t.place(0, q, stand([0, 0, z], turn).at, true);
      t.place(1, q, stand([5, 0, z], turn).at);
      t.touching();
      expect(lowest(0)).toBeCloseTo(0, 5);
      const [own, held] = [0, 1].map((r) => corners(t).filter((_, g) => t['owner'][g] === r)), up = lowest(1);
      own.forEach((shape, g) => expect(furthest(shape, held[g].map((v): Vec3 => [v[0] - 5, v[1], v[2] - up]))).toBeLessThan(2e-6));
    }
    t.dispose();
  });

  it('keeps a robot where it was when its pose is no number', () => {
    const t = team(2);
    t.place(0, arm.home, spot(0));
    t.place(1, arm.home, spot(5));
    t.place(1, arm.home.map(() => NaN), spot(0));
    expect(pairs(t)).toEqual([]);
    t.dispose();
  });
});
