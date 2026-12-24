import { describe, expect, it } from 'vitest';
import { checkBuild, misfit } from '@/core/build/checks/check';
import type { Figures, Loadout } from '@/core/build/checks/types';
import type { P2 } from '@/core/math/planar/hull';
import { rng, uniform } from '@/core/math/random/rng';
import { ARM, BARE, arm, base, loadout, rating } from './parts';

const heavy = arm({ radius: 0.3 }, rating(80, 5, 30));

describe('checking a build', () => {
  it('finds nothing wrong when all is well, and has every figure', () => {
    const { figures, findings } = checkBuild(loadout());
    expect(findings).toEqual([]);
    expect(misfit(loadout())).toBeNull();
    expect(figures.deck).toEqual({ value: 35, limit: 50, fill: 0.7, level: 'ok' });
    expect(figures.wrist).toMatchObject({ value: 5, limit: 12, level: 'ok' });
    expect(figures.tip).toMatchObject({ level: 'ok' });
    expect(figures.floor.ahead).toBeCloseTo(0.1, 12);
    expect(figures.top).toBeCloseTo(1.9, 12);
    expect(figures.weight).toBe(92);
  });

  it('puts what stops it before what to take care with, one finding a check', () => {
    const narrow = base({ span: [0.9, 0.9, 0.9, 0.9], stance: [[0.3, 0.15], [-0.3, 0.15], [-0.3, -0.15], [0.3, -0.15]] });
    const { findings } = checkBuild(loadout({ arm: heavy, base: narrow, load: 6 }));
    expect(findings.map((f) => [f.level, f.short])).toEqual([
      ['stop', 'Too heavy'], ['stop', "Can't lift 6 kg"], ['stop', 'Tips over'], ['stop', 'Too wide'], ['care', 'Floor out of reach'],
    ]);
    const mixed = checkBuild(loadout({ base: base({}, rating(60, null)), at: { x: 0.25, y: 0, yaw: 0 }, load: 8 })).findings;
    expect(mixed.map((f) => [f.level, f.short])).toEqual([['stop', 'Off the deck'], ['care', 'Payload unknown'], ['care', 'Tips in a hard stop']]);
  });

  it('gives a row in a list a few words, for what stops it only', () => {
    expect(misfit(loadout({ arm: heavy }))).toBe('Too heavy');
    expect(misfit(loadout({ load: 11 }))).toBe("Can't lift 11 kg");
    expect(misfit(loadout({ base: base({ stance: [[0.1, 0.1], [-0.1, 0.1], [-0.1, -0.1], [0.1, -0.1]] }) }))).toBe('Tips over');
    expect(misfit(loadout({ arm: arm({ radius: 0.25 }) }))).toBe('Too wide');
    const warned = loadout({ load: 8 });
    expect(checkBuild(warned).findings.map((f) => f.level)).toEqual(['care']);
    expect(misfit(warned)).toBeNull();
  });

  it('does not hold it against a base that the arm is too weak', () => {
    const l = loadout({ load: 11 });
    expect(misfit(l, 'base')).toBeNull();
    expect(misfit({ ...l, load: 30 }, 'base')).toBe('Carries too little');
    expect(misfit(loadout({ arm: arm({ radius: 0.25 }) }), 'base')).toBe('Deck too small');
    expect(misfit({ ...l, at: { x: 0.25, y: 0, yaw: 0 } }, 'base')).toBe('Off the deck');
  });

  it('calls no unknown figure fine, and no unknown pair a misfit', () => {
    const l = loadout({ base: base({}, null), arm: arm({}, null) });
    const { figures, findings } = checkBuild(l);
    expect([figures.deck.level, figures.wrist.level, figures.tip.level]).toEqual(['care', 'care', 'care']);
    expect([figures.deck.value, figures.deck.limit, figures.wrist.limit, figures.tip.margin, figures.weight]).toEqual([null, null, null, null, null]);
    expect(findings.map((f) => f.short)).toEqual(['Weight unknown', 'Payload unknown']);
    expect(misfit(l)).toBeNull();
  });

  it('takes what a search on the robot found for its reach, and the tables for all the rest', () => {
    const l = loadout({ load: 8 }), plain = checkBuild(l), none = { ahead: null, behind: null, left: null, right: null };
    const floor = { ...none, left: 0.2 }, table = { ...none, ahead: 0.15 }, { figures, findings } = checkBuild(l, { floor, table, blocked: ['ahead', 'behind'] });
    expect(figures).toEqual({ ...plain.figures, floor, table });
    expect(findings).toEqual([...plain.findings, {
      level: 'care', part: 'arm', short: 'Floor out of reach', text: 'The Arm reaches the floor to the left of the Cart, but not in front of it: the Cart itself is in the way.',
    }]);
  });

  it('leaves the load out of the weight of the robot', () => {
    expect(checkBuild(loadout({ load: 40 })).figures.weight).toBe(92);
    expect(checkBuild(loadout({ tool: BARE, arm: { ...ARM, rating: rating(20, 12) } })).figures.weight).toBe(80);
  });
});

const next = rng(5);
const between = (lo: number, hi: number) => uniform(next, lo, hi);
/** Any robot at all, with stance, weights, reach and place drawn at random. */
function some(): Loadout {
  const [half, side] = [between(0.1, 0.5), between(0.1, 0.4)], reach = between(0.2, 1.6);
  const stance: P2[] = [[half, side], [-half, side], [-half, -side], [half, -side]];
  return loadout({
    base: base({ stance, height: between(0.1, 1), com: [between(-0.1, 0.1), between(-0.05, 0.05), between(-0.3, 0)] }, rating(between(3, 120), between(5, 100))),
    arm: arm({ reach, lean: between(0.2, 0.5) * reach }, rating(between(1, 40), between(0.5, 30), between(0, 15))),
    at: { x: between(-0.3, 0.3), y: between(-0.2, 0.2), yaw: 0 },
  });
}

describe('a heavier load', () => {
  const RANK = { ok: 0, care: 1, stop: 2 };
  const ranks = ({ deck, wrist, tip }: Figures) => [deck, wrist, tip].map((g) => RANK[g.level]);

  it('never makes anything better', () => {
    for (let trial = 0; trial < 200; trial++) {
      const l = some();
      let before = checkBuild({ ...l, load: 0 }), was = misfit({ ...l, load: 0 });
      for (const load of [0.5, 1, 2, 5, 10, 20, 50, 200]) {
        const now = checkBuild({ ...l, load }), [a, b] = [before.figures, now.figures];
        ranks(b).forEach((r, i) => expect(r).toBeGreaterThanOrEqual(ranks(a)[i]));
        expect(b.deck.value!).toBeGreaterThan(a.deck.value!);
        expect(b.wrist.value!).toBeGreaterThan(a.wrist.value!);
        expect(b.tip.margin!).toBeLessThanOrEqual(a.tip.margin! + 1e-12);
        expect(b.tip.jolted!).toBeLessThanOrEqual(a.tip.jolted! + 1e-12);
        expect(b.tip.fill!).toBeGreaterThanOrEqual(a.tip.fill! - 1e-12);
        if (was) expect(misfit({ ...l, load })).not.toBeNull();
        [before, was] = [now, misfit({ ...l, load })];
      }
    }
  });

  it('gets no credit where it would steady the robot', () => {
    // The base is about to go over its front edge, and the arm behind it holds the load short of that edge.
    const l = loadout({ base: base({ com: [0.28, 0, -0.2] }), arm: arm({ reach: 0.2, lean: 0.1 }), at: { x: -0.2, y: 0, yaw: 0 } });
    const [none, some] = [0, 10].map((load) => checkBuild({ ...l, load }).figures.tip);
    expect(some.margin).toBe(none.margin);
    expect(some.side).toBe('ahead');
  });
});

it('says everything in whole, clean sentences', () => {
  const said = new Set<string>();
  for (let trial = 0; trial < 500; trial++) {
    const l = some(), forget = (r: typeof l.base.rating, odds: number) => (next() < odds ? null : { ...r!, ...(next() < odds ? { mass: null } : {}), ...(next() < odds ? { payload: null } : {}) });
    const unsure = { ...l, base: { ...l.base, rating: forget(l.base.rating, 0.2) }, arm: { ...l.arm, rating: forget(l.arm.rating, 0.2) } };
    const { findings } = checkBuild({ ...unsure, tool: next() < 0.3 ? BARE : l.tool, load: next() < 0.2 ? 0 : between(0.05, 30) });
    for (const f of findings) said.add(f.text).add(`${f.short}.`);
  }
  expect(said.size).toBeGreaterThan(300);
  for (const text of said) {
    expect(text).toMatch(/^[A-Z][^!\u2014]*[a-z]\.$/);
    expect(text).not.toMatch(/NaN|undefined|null|Infinity| {2}| [,.;:]|-\d|\b0 k?g|\b0 cm/);
  }
});
