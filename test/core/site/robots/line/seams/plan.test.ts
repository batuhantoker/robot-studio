/** What an arm decides to do of a seam, from where it waits: where it gets in, in which order, and where it comes out. */
import { describe, expect, it } from 'vitest';
import type { Arm, Stop } from '@/core/site/robots/arm/types';
import type { Berth } from '@/core/site/robots/line/berth';
import type { Holding } from '@/core/site/robots/line/seams/holding';
import { Plan } from '@/core/site/robots/line/seams/plan';
import type { Planner } from '@/core/site/robots/work/planner';

const I = { R: [1, 0, 0, 0, 1, 0, 0, 0, 1], p: [0, 0, 0] }, joint = { type: 'hinge', limits: [-10, 10] }, slide = { type: 'slide', axis: [0, 0, 1], limits: [-9, 9] };
const arm = { ready: [0, 0, 0], grip: {}, tool: { approach: [0, 0, -1], side: [1, 0, 0], beyond: 0 }, chain: { base: I, tip: I, joints: [slide, joint, joint].map((j) => ({ axis: [0, 0, 1], fixed: I, q0: 0, ...j })) } } as unknown as Arm;

interface Case {
  /** Whether it gets to a spot and away from it, held that way. */
  opens(i: number, turn: number): boolean;
  /** Whether it can be held like that there, and go straight on to the next. */
  holds?(i: number, turn: number): boolean;
  leads?(i: number, turn: number): boolean;
  /** Not done on the spot, but along a little way. */
  isLong?: boolean;
}

function made({ opens, holds = () => true, leads = () => true, isLong = false }: Case) {
  const holding = {
    turns: 2, once: 9, at: () => [1, 0, 0],
    holds: (i, _, turn) => (holds(i, turn) ? [0, ...(isLong ? [0.01] : [])].map((more) => [0.1 * i + more, 0.2 * turn, 0]) : null),
    links: (a, b) => (leads(a.i, a.turn) ? [a.poses.at(-1)!, b.poses[0]] : null),
    leaves: ({ poses }) => ({ out: poses }),
  } satisfies Partial<Holding> as unknown as Holding;
  const rest: Stop = { out: [[5, 0, 0]], lean: 0 }, isOpen = (s: Stop) => s === rest || opens(Math.round(s.out[0][0] * 10), Math.round(s.out[0][1] * 5));
  const planner = { trip: (from: Stop, to: Stop) => (isOpen(from) && isOpen(to) ? { time: 1, at: () => [0, 0, 0] } : null) } as unknown as Planner;
  const it = new Plan({ arm, planner, holding, berth: { passes: () => true } as unknown as Berth, share: [[[0, 1, 2, 3, 4]]], waits: () => [rest] });
  for (let i = 0; i < 99 && !it.isReady; i++) it.goesOn();
  return it;
}

/** The order it does five spots in, which way its tool is turned for each, and how often it goes in. */
function plan(as: Case) {
  const deeds = made(as).deeds.flat();
  return { order: deeds.map((d) => d.i), turns: deeds.map((d) => Math.round(d.from.out[0][1] * 5)), goesIn: deeds.filter((d, n) => !d.hop || d.hop.after !== deeds[n - 1]).length };
}

describe('the plan for a seam', () => {
  it('goes in at one end and comes out at the other', () => {
    expect(plan({ opens: (i) => i === 0 || i === 4 })).toEqual({ order: [0, 1, 2, 3, 4], turns: [0, 0, 0, 0, 0], goesIn: 1 });
  });

  it('goes there and back where only one end is open, whichever that is', () => {
    expect(plan({ opens: (i) => i < 2 }).order).toEqual([0, 2, 4, 3, 1]);
    expect(plan({ opens: (i) => i > 2 }).order).toEqual([4, 2, 0, 1, 3]);
    expect([0, 2, 4].map((one) => plan({ opens: (i) => i === one }).order)).toEqual([[], [], []]);
    // Strokes have a beginning and an end of their own.
    expect(plan({ opens: (i) => i < 2, isLong: true }).order).toEqual([]);
  });

  it('takes the way to hold the tool that does most of it, not the first that does some', () => {
    const cut = { opens: (i: number, turn: number) => turn === 1 || i < 3, leads: (i: number, turn: number) => turn === 1 || i !== 2 };
    expect(plan(cut)).toEqual({ order: [0, 1, 2, 3, 4], turns: [1, 1, 1, 1, 1], goesIn: 1 });
  });

  it.each([['spot', false], ['stroke', true]])('leads on from each %s to the end of the row', (_, isLong) => {
    const it = made({ opens: (i) => i === 0 || i === 4, isLong }), [deeds] = it.deeds, way: Stop[] = [];
    for (let at: Stop | undefined = deeds[0].from; at && way.length < 20; at = it.on(at, 0)?.to) way.push(at);
    expect(way).toEqual([...new Set(deeds.flatMap((d) => [d.from, d.to]))]);
    expect(it.on(it.rest!, 0)).toBeUndefined();
  });

  it('does what that leaves out another way', () => {
    expect(plan({ opens: () => true, holds: (i, turn) => (turn ? i > 1 : i < 3) })).toEqual({ order: [0, 1, 2, 3, 4], turns: [0, 0, 0, 1, 1], goesIn: 2 });
  });
});
