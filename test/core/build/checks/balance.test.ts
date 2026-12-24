import { describe, expect, it } from 'vitest';
import { type Mass, holds, margin, standing } from '@/core/build/checks/balance';
import { type P2, convexHull } from '@/core/math/planar/hull';
import { rng, uniform } from '@/core/math/random/rng';
import { margin as inside } from '@/core/motion/stepping/support';

const SQUARE: P2[] = [[0.3, 0.25], [-0.3, 0.25], [-0.3, -0.25], [0.3, -0.25]];
const least = (stance: P2[], masses: Mass[], jolted = false) => Math.min(...standing(stance, masses).map((s) => margin(s, jolted)));

const next = rng(11);
const between = (lo: number, hi: number) => uniform(next, lo, hi);
const someStance = (size = 1): P2[] => Array.from({ length: 3 + Math.floor(next() * 6) }, (): P2 => [size * between(-0.6, 0.6), size * between(-0.5, 0.5)]);
const someMasses = (): Mass[] => [
  { kg: between(5, 80), at: [between(-0.1, 0.1), between(-0.1, 0.1)], out: 0, up: between(0.1, 0.6) },
  { kg: between(1, 30), at: [between(-0.2, 0.2), between(-0.2, 0.2)], out: between(0, 0.4), up: between(0.2, 1) },
  { kg: between(0, 15), at: [between(-0.2, 0.2), between(-0.2, 0.2)], out: between(0.2, 1.2), up: between(0.2, 1) },
];

/** The balance point with the arm pointing along `a`, by adding up every weight where it then is. */
function pointAt(masses: Mass[], a: number): P2 {
  const total = masses.reduce((s, m) => s + m.kg, 0);
  return [
    masses.reduce((s, m) => s + m.kg * (m.at[0] + m.out * Math.cos(a)), 0) / total,
    masses.reduce((s, m) => s + m.kg * (m.at[1] + m.out * Math.sin(a)), 0) / total,
  ];
}
const turn = (n: number) => Array.from({ length: n }, (_, k) => (2 * Math.PI * k) / n);

describe('the balance point against the stance', () => {
  it('comes out as it does by hand', () => {
    // 100 kg in all: 20 kg goes out 0.3 m and 10 kg goes out 1 m, so 0.16 m; its height is 0.44 m.
    const masses: Mass[] = [
      { kg: 60, at: [0, 0], out: 0, up: 0.3 }, { kg: 20, at: [0, 0], out: 0.3, up: 0.7 },
      { kg: 10, at: [0, 0], out: 0, up: 0.5 }, { kg: 10, at: [0, 0], out: 1, up: 0.7 },
    ];
    const stands = standing(SQUARE, masses);
    expect(stands.map((s) => s.normal.map((v) => Math.round(v) + 0))).toEqual([[0, -1], [1, 0], [0, 1], [-1, 0]]);
    [0.09, 0.14, 0.09, 0.14].forEach((v, i) => expect(margin(stands[i])).toBeCloseTo(v, 12));
    expect(stands[0].jolt).toBeCloseTo((0.44 * 2.5) / 9.81, 12);
    expect(margin(stands[0], true)).toBeCloseTo(0.09 - 0.1121, 4);
  });

  it('takes the stance in any order, with points inside it', () => {
    const masses = someMasses(), [a, b, c, d] = SQUARE;
    expect(least([c, a, [0.1, 0.1], d, b], masses)).toBeCloseTo(least(SQUARE, masses), 12);
    expect(least([d, c, b, a], masses)).toBeCloseTo(least(SQUARE, masses), 12);
  });

  it('matches trying every direction, on any stance', () => {
    let stood = 0;
    for (let trial = 0; trial < 150; trial++) {
      const stance = someStance(), masses = someMasses(), poly = convexHull(stance);
      const tried = Math.min(...turn(1440).map((a) => inside(poly, pointAt(masses, a))));
      const formula = least(stance, masses);
      if (formula < 0) expect(tried).toBeLessThan(0);
      else {
        stood++;
        expect(tried).toBeCloseTo(formula, 5);
      }
    }
    expect(stood).toBeGreaterThan(30);
    expect(stood).toBeLessThan(120);
  });

  it('matches trying every direction of the arm with every direction of a jolt', () => {
    let stood = 0;
    for (let trial = 0; trial < 20; trial++) {
      const stance = someStance(3), masses = someMasses(), poly = convexHull(stance);
      const { jolt } = standing(stance, masses)[0];
      const tried = Math.min(...turn(120).flatMap((a) => {
        const [x, y] = pointAt(masses, a);
        return turn(120).map((b) => inside(poly, [x + jolt * Math.cos(b), y + jolt * Math.sin(b)]));
      }));
      const formula = least(stance, masses, true);
      if (formula < -1e-3) expect(tried).toBeLessThan(0);
      if (formula < 0) continue;
      stood++;
      expect(tried).toBeCloseTo(formula, 3);
    }
    expect(stood).toBeGreaterThan(4);
    expect(stood).toBeLessThan(16);
  });
});

describe('the most it holds', () => {
  const at = (load: number, left = 0.05) => standing(SQUARE, [{ kg: 60, at: [0.02, left], out: 0, up: 0.3 }, { kg: 20, at: [0, 0], out: 0.3, up: 0.7 }, { kg: load, at: [0, 0], out: 1, up: 0.7 }]);

  it('is where the moment about the weakest edge runs out, rounded down', () => {
    // About the left edge: 60 × (0.25 − 0.05) − 20 × (0.3 − 0.25) = 11, less 0.75 for every kilogram: 14.67 kg.
    expect(holds(at(0), at(30), 30)).toBe(14);
    expect(margin(at(14)[2])).toBeGreaterThan(0);
    expect(margin(at(15)[2])).toBeLessThan(0);
  });

  it('is given more closely the less it is', () => {
    // With the 60 kg further to the left the 11 becomes 5 (6.67 kg), then 0.5 (0.667 kg).
    expect(holds(at(0, 0.15), at(30, 0.15), 30)).toBe(6.6);
    expect(holds(at(0, 0.225), at(30, 0.225), 30)).toBe(0.66);
  });

  it('does not depend on the load that was asked for', () => {
    for (const load of [15, 20, 50, 400]) expect(holds(at(0), at(load), load)).toBe(14);
  });
});
