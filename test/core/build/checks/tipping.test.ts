import { describe, expect, it } from 'vitest';
import { tipping } from '@/core/build/checks/tipping';
import type { Loadout } from '@/core/build/checks/types';
import type { BasePart } from '@/core/build/parts/types';
import { ARM, BARE, arm, base, loadout, rating } from './parts';

const text = (change: Partial<Loadout>) => tipping(loadout(change)).finding?.text;
/** Of 50 kg, on a stance this far ahead, behind and to the sides. */
const small = (ahead: number, behind: number, side: number) => base({ stance: [[ahead, side], [-behind, side], [-behind, -side], [ahead, -side]] }, rating(50, 50));

describe('tipping over', () => {
  it('has figures that come out as they do by hand', () => {
    // 95 kg in all: (20 × 0.3 + 5 × 1) / 95 = 0.1158 m out, 0.25 m to the side.
    const { figure, finding } = tipping(loadout());
    expect(figure.value).toBeCloseTo(11 / 95, 12);
    expect(figure.limit).toBeCloseTo(0.25, 12);
    expect(figure.fill).toBeCloseTo(11 / 95 / 0.25, 12);
    expect(figure.margin).toBeCloseTo(0.25 - 11 / 95, 12);
    expect(figure.side).toMatch(/left|right/);
    // Its balance point is 0.4263 m up.
    expect(figure.jolted).toBeCloseTo(0.25 - 11 / 95 - (2.5 / 9.81) * ((60 * 0.3 + 20 * 0.7 + 10 * 0.5 + 5 * 0.7) / 95), 12);
    expect([figure.level, finding]).toEqual(['ok', null]);
  });

  it('moves with the arm on the deck', () => {
    // 25 of the 95 kg stand further ahead: at first the sides stay the nearer edges, whichever way it faces.
    expect(tipping(loadout({ at: { x: 0.1, y: 0, yaw: 1 } })).figure.margin).toBeCloseTo(0.25 - 11 / 95, 12);
    const ahead = tipping(loadout({ at: { x: 0.25, y: 0, yaw: 0 } })).figure;
    expect(ahead).toMatchObject({ side: 'ahead' });
    expect(ahead.margin).toBeCloseTo(0.3 - (25 * 0.25) / 95 - 11 / 95, 12);
  });

  it('takes the balance point of the base itself into account', () => {
    const { figure } = tipping(loadout({ base: base({ com: [-0.2, 0, -0.2] }) }));
    expect(figure).toMatchObject({ side: 'behind' });
    expect(figure.margin).toBeCloseTo(0.3 - (60 * 0.2) / 95 - 11 / 95, 12);
  });

  it('leaves the casting where it stands when the arm turns', () => {
    // The table's 0.3 m hold ahead. Behind, a casting that pulls 0.05 m that way counts twice: 0.4 m.
    const heavy = arm({ cast: [-0.05, 0] }), margin = (b: BasePart, yaw = 0) => tipping(loadout({ arm: heavy, base: b, at: { x: 0, y: 0, yaw } })).figure.margin;
    const ahead = 0.2 - (20 * 0.3 + 5) / 85, behind = 0.2 - (20 * 0.4 + 5) / 85;
    expect([margin(small(0.2, 0.5, 0.5)), margin(small(0.5, 0.2, 0.5))]).toEqual([expect.closeTo(ahead, 12), expect.closeTo(behind, 12)]);
    expect([margin(small(0.2, 0.5, 0.5), Math.PI), margin(small(0.5, 0.2, 0.5), Math.PI)]).toEqual([expect.closeTo(behind, 12), expect.closeTo(ahead, 12)]);
  });

  it('has the control box lying in the middle of the deck, wherever the arm stands', () => {
    const { figure } = tipping(loadout({ base: base({ middle: [-0.2, 0] }), at: { x: 0.2, y: 0, yaw: 0 } }));
    expect(figure.side).toMatch(/left|right/);
    expect(tipping(loadout({ base: base({ middle: [-0.6, 0] }) })).figure.margin).toBeCloseTo(0.3 - (10 * 0.6) / 95 - 11 / 95, 12);
  });

  it('says which way it goes over, and what it could hold there', () => {
    // About an edge 0.125 m out: 60 × 0.125 − 20 × 0.175 − 2 × 0.875 = 2.25, less 0.875 for every kilogram: 2.57 kg.
    const { figure, finding } = tipping(loadout({ base: small(0.125, 0.5, 0.5), load: 8 }));
    expect(finding).toEqual({ level: 'stop', part: 'base', short: 'Tips over', text: 'Stretched out ahead with 8 kg, it tips over. With 2.5 kg it stands.' });
    expect(figure).toMatchObject({ level: 'stop', fill: 1, side: 'ahead' });
    expect(figure.margin).toBeCloseTo((2.25 - 8 * 0.875) / 90, 12);
    expect(text({ base: small(0.5, 0.125, 0.5), load: 8 })).toBe('Stretched out behind with 8 kg, it tips over. With 2.5 kg it stands.');
    expect(text({ base: small(0.5, 0.5, 0.125), load: 8 })).toBe('Stretched out to either side with 8 kg, it tips over. With 2.5 kg it stands.');
    expect(text({ base: small(0.125, 0.125, 0.125), load: 8 })).toBe('Stretched out with 8 kg, it tips over. With 2.5 kg it stands.');
  });

  it('holds what it says it holds, and no more', () => {
    for (const load of [3, 5, 8, 11, 30]) {
      const l = loadout({ base: small(0.125, 0.5, 0.3), load }), most = Number(tipping(l).finding!.text.match(/With ([\d.]+) kg it stands/)![1]);
      expect(tipping({ ...l, load: most }).finding?.level).not.toBe('stop');
      expect(tipping({ ...l, load: most + 0.11 }).finding?.level).toBe('stop');
    }
  });

  it('tells one side from the other when the arm stands off the middle', () => {
    for (const [y, side] of [[0.15, 'left'], [-0.15, 'right']] as const) {
      const { figure, finding } = tipping(loadout({ base: small(0.6, 0.6, 0.15), load: 8, at: { x: 0, y, yaw: 0 } }));
      expect(figure.side).toBe(side);
      expect(finding!.text).toMatch(new RegExp(`^Stretched out to the ${side} with 8 kg, it tips over\\.`));
    }
  });

  it('names every way it goes over, the worst first', () => {
    expect(text({ base: small(0.12, 0.11, 0.5), load: 8 })).toMatch(/^Stretched out behind or ahead with 8 kg/);
    expect(text({ base: small(0.11, 0.5, 0.12), load: 8 })).toMatch(/^Stretched out ahead or to either side with 8 kg/);
    expect(text({ base: small(0.5, 0.12, 0.11), load: 8 })).toMatch(/^Stretched out to either side or behind with 8 kg/);
  });

  it('names a slanted way out on three wheels', () => {
    // Two wheels ahead and one behind: the two long edges face backwards and outwards, and lie nearer than the front one.
    const three = base({ stance: [[0.2, 0.35], [-0.35, 0], [0.2, -0.35]] }, rating(50, 50));
    expect(text({ base: three, load: 10 })).toMatch(/^Stretched out behind and to either side with 10 kg, it tips over/);
    expect(text({ base: three, load: 10, at: { x: 0, y: 0.1, yaw: 0 } })).toMatch(/^Stretched out behind and to the left with 10 kg, it tips over/);
  });

  it('says when it goes over even with nothing to lift', () => {
    expect(text({ base: small(0.05, 0.5, 0.5) })).toBe('Stretched out ahead, it tips over even without a load.');
    expect(text({ base: small(0.05, 0.5, 0.5), load: 0 })).toBe('Stretched out ahead, it tips over.');
  });

  it('warns of a hard stop when it only just stands', () => {
    const { figure, finding } = tipping(loadout({ load: 8 }));
    expect(finding).toEqual({ level: 'care', part: 'base', short: 'Tips in a hard stop', text: 'Stretched out to either side with 8 kg it stands, but a hard stop or turn tips it over.' });
    expect(figure.level).toBe('care');
    expect(figure.margin).toBeCloseTo(0.09, 12);
    expect(figure.jolted).toBeCloseTo(-0.0221, 4);
    expect(text({ base: base({ height: 1.5 }) })).toBe('Stretched out it stands, but a hard stop or turn tips it over even without a load.');
  });

  it('leaves a hard stop to the legs, which step to catch it', () => {
    const { figure, finding } = tipping(loadout({ load: 8, base: base({ legs: true }) }));
    expect([figure.level, figure.jolted, finding]).toEqual(['ok', null, null]);
    expect(figure.margin).toBeCloseTo(0.09, 12);
    expect(tipping(loadout({ load: 50, base: base({ legs: true }) })).finding).toMatchObject({ level: 'stop', short: 'Tips over' });
  });

  it('is more easily jolted the higher it carries its weight', () => {
    const [low, high] = [0.1, 0.9].map((height) => tipping(loadout({ base: base({ height }) })).figure);
    expect(high.margin).toBeCloseTo(low.margin!, 12);
    expect(high.jolted!).toBeLessThan(low.jolted! - 0.1);
  });

  it('says so when a weight is not known, once', () => {
    const none = { value: null, limit: null, fill: null, level: 'care', margin: null, side: null, jolted: null };
    const heavy = tipping(loadout({ base: base({}, rating(null, 50)) }));
    expect(heavy.figure).toEqual(none);
    expect(heavy.finding).toMatchObject({ level: 'care', part: 'base', text: "What the Cart weighs isn't known, so nobody can say whether it tips over." });
    // The check on the base's load has said it of the arm.
    expect(tipping(loadout({ arm: arm({}, rating(null, 12)) }))).toEqual({ figure: none, finding: null });
  });

  it('needs no tool', () => {
    expect(tipping(loadout({ tool: BARE, load: 0, arm: { ...ARM } })).figure.value).toBeCloseTo((20 * 0.3) / 90, 12);
  });
});
