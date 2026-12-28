/** One arm on the part it works on: on and off it, along it, and from row to row. */
import { describe, expect, it } from 'vitest';
import { rodrigues } from '@/core/math/linear/mat3';
import { type Vec3, dot, norm, sub } from '@/core/math/linear/vec';
import { pointsAt } from '@/core/site/robots/arm/aim';
import { othersOf } from '@/core/site/robots/arm/ready';
import type { Leg, Poses, Stop } from '@/core/site/robots/arm/types';
import { Over } from '@/core/site/robots/cover/over';
import { coatOf } from '@/core/site/surface/coat';
import { finishOf } from '@/core/site/surface/finishes';
import { type Patch, patchOf } from '@/core/site/surface/patch';
import { armAt } from '../../../../support/site/arms';

const SAND = finishOf({ does: 'sand', wide: 0.067 }), C = Math.SQRT1_2, HELD = { x: 0.7, y: 0, yaw: 0 };
/** Leaning back by 45° before an arm that looks along x. */
const patch = patchOf('panel', 0.5, 0.3, { R: [0, C, -C, -1, 0, 0, 0, C, C], p: [0, 0, 0.2] }), arm = armAt({ x: 0, y: 0, yaw: 0 });
const over = (isClear: (poses: Poses) => boolean = () => true): Over => { const all = new Over(arm, patch, HELD, SAND, isClear); while (!all.course.isReady) all.course.goesOn(); return all; };
const tip = (q: readonly number[]): Vec3 => pointsAt(arm, q).p, HOME = { out: [arm.ready], lean: 0 };
/** How fast the tool is in the middle of a way. */
const pace = (leg: Leg) => { const t = leg.time / 2; return norm(sub(tip(leg.at(t + 0.01)), tip(leg.at(t)))) / 0.01; };

describe('over a part an arm', () => {
  const all = over(), { us, vs } = all.course.rows, n = us.length, last = vs.length - 1;

  it('begins at the top when it comes from afar, and with what is nearest when it is on it', () => {
    const rows = all.left(1, undefined, [], HOME, arm.ready), at = n + 2, stop = all.stop(at)!;
    expect(rows.map((r) => Math.floor(r.from / n))).toEqual(vs.map((_, i) => last - i));
    const near = all.left(1, undefined, [], stop, stop.out[0]);
    expect(near.map((r) => Math.floor(r.from / n)).slice(0, 3).sort()).toEqual([0, 1, 2]);
    // Either way round, so that the end it begins at is the near one.
    expect(near[0].from % n).toBe(0);
    const far = all.stop(2 * n - 1)!;
    expect(all.left(1, undefined, [], far, far.out[0])[0]).toEqual({ from: 2 * n - 1, to: n });
  });

  it('goes on where somebody else has left it, and leaves corners that can’t get more', () => {
    const one = over(), { rows } = one.course, half = Math.ceil(vs.length / 2), got = coatOf(patch, SAND, rows, (at) => at >= half * n), corner = got.length - 1;
    expect(got[corner]).toBeLessThan(SAND.wants);
    expect(one.left(1, got, [], HOME, arm.ready).map((r) => Math.floor(r.from / n))).toEqual(vs.map((_, i) => half - 1 - i).filter((row) => row >= 0));
    // Where it was only begun there is still something to do.
    expect(one.left(2, got.map((v) => v / 2), [], HOME, arm.ready)).toHaveLength(vs.length);
  });

  it('does all that it can standing as it does before it stands another way', () => {
    const arm = armAt({ x: 0, y: 0, yaw: 0 }, { preset: 'ur5e' }), isUsual = (q: readonly number[]) => Math.sin(q[4]) * Math.sin(arm.ready[4]) > 0, one = new Over({ ...arm, others: othersOf(arm, arm.ready, () => true) }, patch, HELD, SAND, (poses) => poses.every((q) => !isUsual(q) || pointsAt(arm, q).p[1] > 0));
    while (!one.course.isReady) one.course.goesOn();
    const ways = (here: Stop) => one.left(1, undefined, [], here, here.out[0]).map(({ from }) => Math.min(one.course.stands(from), 1)), at = Array.from({ length: n * vs.length }, (_, i) => i).find((i) => one.course.stands(i))!;
    const first = ways({ out: [arm.ready], lean: 0 }), then = ways(one.stop(at)!);
    expect(new Set(first).size).toBe(2);
    expect(first).toEqual([...first].sort());
    expect(then).toEqual([...first].sort().reverse());
  });

  it('goes along a row at the pace of what it does, from one end to the other or back', () => {
    for (const row of [{ from: 0, to: n - 1 }, { from: n - 1, to: 0 }]) {
      const leg = all.along(row);
      expect(leg.at(0)).toEqual(all.course.pose(row.from));
      expect(norm(sub(tip(leg.at(leg.time)), all.course.place(row.to).p))).toBeLessThan(2e-3);
      expect(pace(leg)).toBeCloseTo(SAND.pace, 2);
    }
  });

  it('stays on the part from the end of a row to the next one, not to one further off, nor where something is in the way', () => {
    const here = all.stop(n - 1)!, link = all.link(here, 2 * n - 1)!;
    expect(pace(link)).toBeLessThan(1.05 * SAND.pace);
    expect(link.at(link.time)).toEqual(all.course.pose(2 * n - 1));
    expect([all.link(here, 3 * n - 1), all.link(here, n), all.link(HOME, 0)]).toEqual([null, null, null]);
    // Nothing lies on the part between these two rows.
    const [low, high] = [n - 1, 2 * n - 1].map((at) => all.course.place(at)), isOn = (p: Vec3) => Math.abs(dot(sub(p, low.p), low.n)) < 5e-3, shut = over((poses) => !poses.some((q) => { const p = tip(q); return isOn(p) && p[2] > low.p[2] + 0.01 && p[2] < high.p[2] - 0.01; }));
    expect(shut.course.pose(2 * n - 1)).not.toBeNull();
    expect(shut.link(shut.stop(n - 1)!, 2 * n - 1)).toBeNull();
  });

  it('has each stop on it and each way along it only once, so that ways between them are found again', () => {
    expect(all.stop(n + 6)!.out).toHaveLength(4);
    expect(all.stop(n + 6)).toBe(all.stop(n + 6));
    expect(all.along({ from: 2, to: 9 })).toBe(all.along({ from: 2, to: 9 }));
    expect(all.along({ from: 9, to: 2 })).not.toBe(all.along({ from: 2, to: 9 }));
  });

  it('cuts a row that is no good as a whole in two, and again, until that is too short', () => {
    const one = over(), rows = () => one.left(1, undefined, [], HOME, arm.ready).filter((r) => r.from < n && r.to < n), [whole] = rows();
    expect([rows().length, one.halves(whole), rows().length]).toEqual([1, true, 2]);
    const halves = rows(), lengths = halves.map((r) => Math.abs(r.to - r.from));
    expect(lengths.reduce((a, b) => a + b)).toBe(n - 2);
    expect(Math.abs(lengths[0] - lengths[1])).toBeLessThan(2);
    for (let i = 0; i < 9; i++) for (const r of rows()) one.halves(r);
    expect(rows().length).toBeLessThan(5);
    expect(rows().every((r) => !one.halves(r))).toBe(true);
  });

  it('doesn’t get to where it has found no way, and tries that again with the next part, or when it is told to', () => {
    const one = over(), row = { from: n - 1, to: 0 }, rows = () => one.left(1, undefined, [], HOME, arm.ready).length;
    expect([rows(), one.did, one.misses]).toEqual([vs.length, false, false]);
    one.marks(row, true);
    expect([rows(), one.did, one.misses, one.far(0.5, 0)]).toEqual([last, false, true, Infinity]);
    one.marks({ from: n, to: 2 * n - 1 });
    expect([rows(), one.did]).toEqual([last - 1, true]);
    expect(one.far(0.5, vs[1])).toBeLessThan(2);
    expect([one.left(2, undefined, [], HOME, arm.ready).length, one.did, one.misses]).toEqual([vs.length, false, false]);
    one.marks(row, true);
    one.forgets();
    expect(one.left(2, undefined, [], HOME, arm.ready)).toHaveLength(vs.length);
  });

  it('knows whether it is still the same part, held where it was', () => {
    const other: Patch = patchOf('panel', 0.5, 0.3, { R: rodrigues([0, 0, 1], 0), p: [0, 0, 0.2] });
    expect([all.isStill(patch, { ...HELD }), all.isStill(patch, { ...HELD, y: 0.1 }), all.isStill(patch, { ...HELD, yaw: 0.1 }), all.isStill(other, HELD), all.isStill(undefined, undefined)]).toEqual([true, false, false, false, false]);
  });
});
