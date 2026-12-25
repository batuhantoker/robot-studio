import { describe, expect, it } from 'vitest';
import { lowestAt, outAt, reaching } from '@/core/build/checks/reach';
import type { Loadout, Side } from '@/core/build/checks/types';
import { ARM, BARE, arm, base, loadout } from './parts';

const { down } = ARM.foot;
const nowhere = { ahead: null, behind: null, left: null, right: null };
const text = (change: Partial<Loadout>) => reaching(loadout(change)).finding?.text;

describe('reading how far out an arm gets pointing down', () => {
  it('reads between the heights it was measured at, and nothing beyond them', () => {
    expect(outAt(down, -0.4)).toBe(0.6);
    expect(outAt(down, -0.3)).toBeCloseTo(0.65, 12);
    expect(outAt(down, 0.6)).toBeCloseTo(0.5, 12);
    expect([outAt(down, -0.61), outAt(down, 0.81), outAt([], 0)]).toEqual([null, null, null]);
  });

  it('takes a height that is off by rounding only', () => {
    expect(outAt(down, 0.1 - 0.7)).toBe(0.2);
    expect(outAt(down, -0.6 - 1e-9)).toBe(0.2);
    expect(outAt(down, 0.8 + 1e-9)).toBe(0.3);
  });

  it('finds the lowest height at which it gets that far', () => {
    expect(lowestAt(down, 0.1)).toBe(-0.6);
    expect(lowestAt(down, 0.4)).toBeCloseTo(-0.5, 12);
    expect(lowestAt(down, 0.7)).toBeCloseTo(-0.2, 12);
    expect([lowestAt(down, 0.81), lowestAt([], 0.1)]).toEqual([null, null]);
  });
});

describe('what the tool reaches', () => {
  it('measures from the edge of the robot, at the floor and at a table', () => {
    // On the floor the flange is 0.4 m under the foot and gets 0.6 m out; at the table 0.35 m above it, 0.7125 m.
    const { figure, finding } = reaching(loadout());
    const near = (got: Record<string, number | null>, want: Record<string, number>) => Object.entries(want).forEach(([side, v]) => expect(got[side]).toBeCloseTo(v, 12));
    near(figure.floor, { ahead: 0.1, behind: 0.2, left: 0.3, right: 0.3 });
    near(figure.table, { ahead: 0.2125, behind: 0.3125, left: 0.4125, right: 0.4125 });
    expect(figure.top).toBeCloseTo(1.9, 12);
    expect(finding).toBeNull();
  });

  it('moves with the arm on the deck', () => {
    const { floor } = reaching(loadout({ at: { x: 0.2, y: -0.1, yaw: 2 } })).figure;
    expect(floor.ahead).toBeCloseTo(0.3, 12);
    expect(floor.behind).toBeNull();
    expect(floor.left).toBeCloseTo(0.2, 12);
    expect(floor.right).toBeCloseTo(0.4, 12);
  });

  it('counts on no more than the first joint allows', () => {
    // 30° short of pointing backwards, it gets 0.6 × cos 30° = 0.5196 m that way.
    const short = 0.6 * Math.cos(Math.PI / 6), turns: [number, number] = [(-5 * Math.PI) / 6, (5 * Math.PI) / 6], limited = arm({ turns });
    const { floor } = reaching(loadout({ arm: limited })).figure;
    expect([floor.ahead, floor.left, floor.behind]).toEqual([0.1, 0.3, short - 0.4].map((v) => expect.closeTo(v, 12)));
    // Turned to the left, its right is where it can't point.
    const turned = reaching(loadout({ arm: limited, at: { x: 0, y: 0, yaw: Math.PI / 2 } })).figure.floor;
    expect([turned.ahead, turned.behind, turned.right]).toEqual([0.1, 0.2, short - 0.3].map((v) => expect.closeTo(v, 12)));
    // More to one side than to the other, but round the back it is the same gap.
    expect(reaching(loadout({ arm: arm({ turns: [turns[0] - 1, turns[1] - 1] }) })).figure.floor.behind).toBeCloseTo(0.2, 12);
    expect(text({ arm: arm({ turns: [-1, 1] }), base: base({ span: [0.6, 0.1, 0.6, 0.6] }) })).toBe("The Arm can't reach the floor from above: in front of the Cart it stops 10 cm short.");
  });

  it('gets lower with a longer tool', () => {
    expect(reaching(loadout({ tool: { kg: 2, length: 0.3 } })).figure.floor.ahead).toBeCloseTo(0.2, 12);
    expect(reaching(loadout({ tool: BARE })).figure).toMatchObject({ floor: { ahead: null, left: expect.closeTo(0.1, 12) }, top: 1.8 });
  });

  it('gets less high with a longer tool when it can only hang', () => {
    expect(reaching(loadout({ arm: arm({ hangs: true }), tool: { kg: 2, length: 0.3 } })).figure.top).toBeCloseTo(1.5, 12);
  });

  it('wants the tool clear of the robot, not just past its edge', () => {
    // 0.6 m out: 4 cm past the front is too close, 6 cm will do.
    expect(reaching(loadout({ base: base({ span: [0.56, 0.4, 0.3, 0.3] }) })).figure.floor.ahead).toBeNull();
    expect(reaching(loadout({ base: base({ span: [0.54, 0.4, 0.3, 0.3] }) })).figure.floor.ahead).toBeCloseTo(0.06, 12);
  });

  it('says where the floor is within reach when it is not in front', () => {
    expect(reaching(loadout({ base: base({ span: [0.6, 0.6, 0.3, 0.3] }) })).finding).toEqual({
      level: 'care', part: 'arm', short: 'Floor out of reach', text: 'The Arm reaches the floor beside the Cart, but not in front of it.',
    });
    expect(text({ base: base({ span: [0.6, 0.4, 0.3, 0.3] }) })).toBe('The Arm reaches the floor beside and behind the Cart, but not in front of it.');
    expect(text({ base: base({ span: [0.6, 0.6, 0.3, 0.6] }) })).toBe('The Arm reaches the floor to the left of the Cart, but not in front of it.');
    expect(text({ base: base({ span: [0.6, 0.6, 0.6, 0.3] }) })).toBe('The Arm reaches the floor to the right of the Cart, but not in front of it.');
    expect(text({ base: base({ span: [0.6, 0.4, 0.6, 0.6] }) })).toBe('The Arm reaches the floor behind the Cart, but not in front of it.');
  });

  it('says how far short it stops, where it comes nearest', () => {
    // Clear of the sides at 0.65 m out, which it reaches from 0.3 m under the foot up: 0.1 m above the floor.
    expect(text({ base: base({ span: [0.7, 0.7, 0.6, 0.6] }) })).toBe("The Arm can't reach the floor from above: beside the Cart it stops 10 cm short.");
    expect(text({ base: base({ span: [0.7, 0.7, 0.6, 0.603] }) })).toMatch(/: beside the Cart it stops 10 cm short\.$/);
    expect(text({ base: base({ span: [0.6, 0.7, 0.7, 0.7] }) })).toBe("The Arm can't reach the floor from above: in front of the Cart it stops 10 cm short.");
    expect(text({ base: base({ span: [0.6, 0.6, 0.6, 0.6] }) })).toBe("The Arm can't reach the floor from above: around the Cart it stops 10 cm short.");
    // 0.3 m out it gets down to 0.55 m under the foot, and the tool takes 0.1 of the 0.9 m.
    expect(text({ base: base({ height: 0.9, span: [0.5, 0.4, 0.25, 0.25] }) })).toBe("The Arm can't reach the floor from above: beside the Cart it stops 25 cm short.");
  });

  it('says so when there is no such place at all', () => {
    const want = "The Arm can't reach the floor from above anywhere around the Cart.";
    expect(text({ base: base({ span: [0.9, 0.9, 0.8, 0.8] }) })).toBe(want);
    // It never points down.
    expect(reaching(loadout({ arm: arm({ down: [] }) }))).toMatchObject({ figure: { floor: nowhere, table: nowhere }, finding: { text: want } });
    // A tool too long to hold upright over the floor.
    expect(text({ tool: { kg: 2, length: 1.4 } })).toBe(want);
  });
});

describe('the reach of a robot that is for something', () => {
  const work = { doing: 'sanding', push: null, tool: null, low: false }, far = { base: base({ span: [0.6, 0.6, 0.3, 0.3] }) };

  it('is looked at on a table, and on the floor only for work down there', () => {
    expect(text(far)).toMatch(/the floor/);
    expect(text({ ...far, work: { ...work, low: true } })).toBe(text(far));
    expect(text({ ...far, work })).toBeUndefined();
  });

  it('is said in the same words', () => {
    expect(reaching(loadout({ base: base({ span: [0.9, 0.9, 0.3, 0.3] }), work })).finding).toEqual({
      level: 'care', part: 'arm', short: 'Table out of reach', text: 'The Arm reaches a table beside the Cart, but not in front of it.',
    });
    expect(text({ arm: arm({ down: [] }), work })).toBe("The Arm can't reach a table from above anywhere around the Cart.");
    expect(text({ base: base({ height: 0.2, span: [0.6, 0.6, 0.6, 0.6] }), arm: arm({ down: [[-0.3, 0.7], [0.1, 0.7]] }), work })).toMatch(/^The Arm can't reach a table from above/);
  });
});

describe('what a search on the robot itself found', () => {
  const free = { ahead: 0.1, behind: 0.2, left: 0.3, right: 0.3 };
  const found = (gone: Side[], blocked: Side[] = gone, l = loadout()) => {
    const floor = { ...free, ...Object.fromEntries(gone.map((s) => [s, null])) };
    return reaching(l, { floor, table: { ...free, ahead: 0.15 }, blocked });
  };
  const says = (...args: Parameters<typeof found>) => found(...args).finding?.text;

  it('goes before the tables', () => {
    const { figure, finding } = found(['behind']);
    expect(figure).toMatchObject({ floor: { ahead: 0.1, behind: null }, table: { ahead: 0.15 }, top: expect.closeTo(1.9, 12) });
    expect(finding).toBeNull();
  });

  it('says that the base is in the way, and where it is not', () => {
    expect(found(['ahead']).finding).toEqual({
      level: 'care', part: 'arm', short: 'Floor out of reach', text: 'The Arm reaches the floor beside and behind the Cart, but not in front of it: the Cart itself is in the way.',
    });
    expect(says(['ahead', 'behind'])).toBe('The Arm reaches the floor beside the Cart, but not in front of it: the Cart itself is in the way.');
    expect(says(['ahead', 'behind', 'left', 'right'])).toBe("The Arm can't reach the floor from above anywhere around the Cart: the Cart itself is in the way.");
  });

  it('blames the base only where it would get there otherwise', () => {
    // Too short for the front, and blocked behind.
    expect(says(['ahead', 'behind'], ['behind'])).toBe('The Arm reaches the floor beside the Cart, but not in front of it.');
    // It runs into itself.
    expect(says(['ahead'], [])).toBe('The Arm reaches the floor beside and behind the Cart, but not in front of it.');
    expect(says(['ahead', 'behind', 'left', 'right'], [])).toBe("The Arm can't reach the floor from above anywhere around the Cart.");
    // Too short on every side: there is nothing for a search to find.
    const high = loadout({ base: base({ height: 0.9, span: [0.5, 0.4, 0.25, 0.25] }) });
    expect(says(['ahead', 'behind', 'left', 'right'], [], high)).toBe("The Arm can't reach the floor from above: beside the Cart it stops 25 cm short.");
  });
});
