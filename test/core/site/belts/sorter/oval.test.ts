import { describe, expect, it } from 'vitest';
import { CARRIER, ROLLS, dropOf } from '@/core/site/belts/sorter/drop';
import { REACH } from '@/core/site/belts/sorter/exits';
import { type SorterSet, along, planOf } from '@/core/site/belts/sorter/oval';
import { STRIPS, WAITS, across } from '@/core/site/belts/sorter/takes';
import { turned } from '@/core/site/frames';

const set = (over: Partial<SorterSet> = {}): SorterSet => ({ exits: 3, apart: 2.5, ways: 'one', pace: 1.5, height: 0.85, ...over });
const sizes = [set(), set({ exits: 1, apart: 1.8, pace: 2, ways: 'two' }), set({ exits: 6, apart: 6, pace: 0.5 }), set({ exits: 4, apart: 3, ways: 'two' })];

describe('the loop of a sorter', () => {
  it('goes round without a gap or a bend, a metre for every metre', () => {
    for (const s of sizes) {
      const plan = planOf({ set: s }), step = 0.01;
      for (let at = -1; at < plan.length + 1; at += step) {
        const a = along(plan, at), b = along(plan, at + step), by = Math.hypot(b.x - a.x, b.y - a.y);
        expect(Math.abs(by - step)).toBeLessThan(1e-5);
        expect(Math.abs(turned(b.yaw - a.yaw))).toBeLessThan(0.006);
        expect(Math.cos(a.yaw) * (b.x - a.x) + Math.sin(a.yaw) * (b.y - a.y)).toBeGreaterThan(0.99 * step);
      }
    }
  });

  it('has its carriers as close as they can go round, and its exits at the same places on both sides, by the letters in the order they are passed', () => {
    for (const s of sizes) {
      const { count, pitch, length, exits, straight } = planOf({ set: s });
      expect([count * pitch, pitch >= 0.8 && pitch < 0.84]).toEqual([expect.closeTo(length, 9), true]);
      expect(exits.map((e) => e.letter).join('')).toBe('ABCDEFGHIJKL'.slice(0, 2 * s.exits));
      expect(exits.every((e, i) => !i || e.s > exits[i - 1].s)).toBe(true);
      exits.slice(0, s.exits).forEach(({ at }, i) => {
        const other = exits[s.exits + i].at;
        expect([other.x + at.x, other.y + at.y, Math.abs(turned(other.yaw - at.yaw)), Math.abs(at.x) < straight / 2]).toEqual([expect.closeTo(0, 9), expect.closeTo(0, 9), expect.closeTo(Math.PI, 9), true]);
      });
    }
  });

  it('takes what comes in across to the middle of a carrier before the first exit lets anything go, at every speed', () => {
    for (const pace of [0.5, 1, 1.5, 2]) {
      const { exits: [first], drop } = planOf({ set: set({ pace, apart: 1.8 }) });
      expect(first.s - drop.before).toBeGreaterThan(STRIPS.from + STRIPS.long);
    }
    expect([across(0), across(WAITS - 0.1), across(STRIPS.from + STRIPS.long / 2), across(9)]).toEqual([0, 0, expect.closeTo(0.5, 9), 1]);
    for (let x = 0; x < 4; x += 0.01) expect(across(x + 0.01) - across(x)).toBeLessThan(0.0068);
  });
});

describe('a parcel that gets off', () => {
  it.each([0.5, 1, 1.5, 2])('at %s m/s leaves its carrier and slides to the middle of the exit without a jolt, and goes on with the rollers', (pace) => {
    const { at, before, takes, far } = dropOf(pace), dt = 1e-3, going = (t: number) => { const a = at(t), b = at(t + dt); return [(b.x - a.x) / dt, (b.y - a.y) / dt]; };
    expect([at(0), at(takes)]).toEqual([{ x: 0, y: -before }, { x: far, y: expect.closeTo(0, 9) }]);
    const [first, last] = [going(0), going(takes + 0.1)];
    expect([first[0] < 0.01, first[1], last[0], last[1]]).toEqual([true, expect.closeTo(pace, 6), expect.closeTo(ROLLS, 6), expect.closeTo(0, 6)]);
    for (let t = 0; t < takes + 0.1; t += dt) {
      const [a, b] = [going(t), going(t + dt)];
      // About as hard as a box holds on to rubber.
      expect(Math.hypot(b[0] - a[0], b[1] - a[1]) / dt).toBeLessThan(5);
    }
    // Three can wait on the rollers, the last one where the next would land.
    expect([far > CARRIER.wide / 2 + 0.15, far + 0.15 + 2 * 0.32 < REACH + 0.01]).toEqual([true, true]);
  });
});
