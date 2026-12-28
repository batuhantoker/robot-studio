/** A robot at work on a part, all over it. */
import { describe, expect, it } from 'vitest';
import { applyTransform } from '@/core/math/linear/transform';
import { type Vec3, norm, sub } from '@/core/math/linear/vec';
import { moved, without } from '@/core/site/edit/change';
import { pointsAt } from '@/core/site/robots/arm/aim';
import type { Stop } from '@/core/site/robots/arm/types';
import type { Finisher } from '@/core/site/robots/cover/finisher';
import type { Over } from '@/core/site/robots/cover/over';
import type { Planner } from '@/core/site/robots/work/planner';
import { runs, staffed } from '../../../../support/site/arms';
import { PART, SAND, at, bench, by, offPart, part, patchOn, robot, sanded, until } from '../../../../support/site/holder';
import { item } from '../../../../support/site/made';

describe('a robot that sands', () => {
  it('goes all over a part, which is changed for the next then, and over that as well', () => {
    const plant = bench(by(SAND)), goes = until(plant, () => part(plant).is === 'goes');
    expect(goes).toBeLessThan(60);
    expect(sanded(plant)).toBeGreaterThan(0.98);
    expect([plant.tally.went, plant.tally.of('main').parts, plant.team.says('main')!.text]).toEqual([1, 1, 'Waits for the next part']);
    until(plant, () => part(plant).n === 2 && !!part(plant).done.sand);
    expect(plant.team.says('main')).toMatchObject({ state: 'works', text: 'Sands the part' });
  });

  it('has its tool on the part for as long as that runs, and touches nothing with the rest', () => {
    const plant = bench(by(SAND)), w = robot(plant), { solids } = plant.layout.items.get('holder-1')!;
    let ran = 0, off = 0, i = 0;
    runs(plant, 45, () => {
      if (i++ % 6) return;
      const tip = applyTransform(w.arm.base, pointsAt(w.arm, w.q).p);
      if (w.runs) [ran, off] = [ran + 1, Math.max(off, offPart(plant, tip))];
      expect(w.arm.touches(w.q, solids, 0)).toBe(false);
    });
    expect(ran).toBeGreaterThan(200);
    // From the middle between four dots it is no further than that.
    expect(off).toBeLessThan(0.016);
  });

  it('goes no faster over it than that takes', () => {
    const plant = bench(by(SAND)), w = robot(plant);
    let was: Vec3 | null = null, fastest = 0;
    runs(plant, 30, () => {
      const { p } = pointsAt(w.arm, w.q);
      if (was && w.runs) fastest = Math.max(fastest, 60 * norm(sub(p, was)));
      was = w.runs ? p : null;
    });
    expect(fastest).toBeLessThan(1.05 * w.finish.pace);
    expect(fastest).toBeGreaterThan(0.9 * w.finish.pace);
  });

  it('goes on with the same part at another speed', () => {
    const plant = bench(by(SAND)), w = robot(plant);
    until(plant, () => (part(plant).done.sand ?? 0) > 100);
    const { done: { sand: before }, n } = part(plant);
    plant.refit({ ...plant.layout.site, robots: [{ ...plant.layout.site.robots![0], set: { on: 'holder-1', speed: 200 } }] });
    expect([w.finish.pace, part(plant).n, part(plant).done.sand! >= before!]).toEqual([0.2, n, true]);
    const left = until(plant, () => part(plant).is === 'goes');
    const slow = bench(by(SAND));
    until(slow, () => (part(slow).done.sand ?? 0) > 100);
    expect(left / until(slow, () => part(slow).is === 'goes')).toBeLessThan(0.75);
    expect(plant.team.says('main')!.text).toBe('Waits for the next part');
  });

  it('begins anew with another part, and goes on after it was carried elsewhere', () => {
    const plant = bench(by(SAND)), { site } = plant.layout;
    until(plant, () => (part(plant).done.sand ?? 0) > 100);
    plant.refit({ ...site, items: [{ ...site.items[0], set: { ...PART, lean: 40 } }] });
    expect(part(plant).done).toEqual({});
    until(plant, () => (part(plant).done.sand ?? 0) > 200);
    const before = part(plant).done.sand!;
    plant.refit(moved(plant.layout.site, { 'holder-1': { x: 0.02, y: 0.03, yaw: 0.05 } }));
    expect(until(plant, () => part(plant).is === 'goes')).toBeLessThan(60);
    expect(before).toBeGreaterThan(200);
    expect(plant.tally.went).toBe(1);
  });

  it('says what is wrong when there is nothing to work on, it can’t get there, or its tool is for something else', () => {
    const plant = bench(by(SAND)), far = bench({ ...by(SAND), at: at(0, 3) }), other = staffed([item('holder-1', 0, 0, 0, PART), item('table-1', 0, 3)], by(SAND, 0, { from: 'table-1' })), holds = bench({ ...by(SAND), arm: {} });
    runs(plant, 3);
    plant.refit({ ...without(plant.layout.site, ['holder-1']), robots: plant.layout.site.robots });
    for (const p of [plant, far, other, holds]) runs(p, 3);
    const says = ['Has nothing to work on', 'Can’t reach Part holder', 'Its tool can’t hold things', 'Its tool can’t sand, paint or scan'];
    // Only to one of them another place is of any use.
    expect([plant, far, other, holds].map((p) => p.team.says('main'))).toEqual(says.map((text, i) => ({ state: 'blocked', text, ...(i === 1 && { elsewhere: true }) })));
    expect(far.says('holder-1')!.state).toBe('waits');
  });
});

it('is through with a part of which all is done but what it finds no way to, and says so where that is all of it', () => {
  for (const isBegun of [true, false]) {
    const plant = bench(by(SAND)), m = part(plant), w = robot(plant), wasOpen = w.arm.touches;
    until(plant, () => !!m.job);
    if (isBegun) {
      // All but the lowest row, by somebody else.
      m.coats.sand!.fill(1, patchOn(plant).along * 3);
      m.done.sand = m.coats.sand!.filter(Boolean).length;
    }
    // A cage stands round the part that it doesn't get through.
    w.arm.touches = (q, solids, gap) => { const far = offPart(plant, applyTransform(w.arm.base, pointsAt(w.arm, q).p)); return (far > 0.1 && far < 0.25) || wasOpen(q, solids, gap); };
    until(plant, () => !!plant.tally.went, 5);
    expect([plant.tally.went, plant.team.says('main')!.text]).toEqual(isBegun ? [1, 'Waits for the next part'] : [0, 'Finds no way to Part holder']);
  }
});

describe('a robot that finds no way from one row to the next', () => {
  /** What it has inside. */
  interface Inside { rest: Stop; here: Stop; planner: Planner; part(): Over }
  const isHigh = ({ arm }: Finisher, { out: [q] }: Stop) => applyTransform(arm.base, pointsAt(arm, q).p)[2] > 0.7;

  /** Every way that is `shut` is none for it. */
  function kept(shut: (w: Finisher, from: Stop, to: Stop, rest: Stop) => boolean) {
    const plant = bench(by(SAND)), w = robot(plant), inside = w as unknown as Inside, { planner } = inside, over = inside.part(), [trip, link] = [planner.trip.bind(planner), over.link.bind(over)];
    planner.trip = (from, to, ...more) => (shut(w, from, to, inside.rest) ? null : trip(from, to, ...more));
    over.link = (here, to) => (shut(w, here, over.stop(to)!, inside.rest) ? null : link(here, to));
    let rests = 0;
    until(plant, () => { rests += Number(!!part(plant).done.sand && inside.here === inside.rest); return part(plant).is === 'goes'; });
    return { rests, says: plant.team.says('main')!.text, share: sanded(plant) };
  }

  it('goes there by the place where it waits', () => {
    const { rests, says, share } = kept((w, from, to, rest) => from !== rest && to !== rest && isHigh(w, from) !== isHigh(w, to));
    expect([rests > 0, says]).toEqual([true, 'Waits for the next part']);
    expect(share).toBeGreaterThan(0.98);
  });

  it('leaves out what there is no way to from anywhere, and goes on', () => {
    const { says, share } = kept((w, _, to, rest) => to !== rest && isHigh(w, to));
    expect(says).toBe('Waits for the next part');
    expect(Math.abs(share - 0.5)).toBeLessThan(0.15);
  });
});
