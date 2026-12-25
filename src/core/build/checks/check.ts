/** What a robot built from these parts can do, and what won't work. */
import { atWrist, onBase } from './load';
import { reaching } from './reach';
import { roomOnDeck } from './room';
import { tipping } from './tipping';
import type { Figures, Finding, Loadout, Measured } from './types';
import { toolForWork } from './work';

function wholeWeight({ base, arm, tool }: Loadout): number | null {
  const own = base.rating?.mass ?? null, mass = arm.rating?.mass ?? null;
  return own === null || mass === null ? null : own + mass + (arm.rating?.box ?? 0) + tool.kg;
}

/** The findings come worst first: what stops it, then what to take care with. `measured` is what a search on the robot itself found; the tables do without. */
export function checkBuild(l: Loadout, measured: Measured | null = null): { figures: Figures; findings: Finding[] } {
  const deck = onBase(l), wrist = atWrist(l), tip = tipping(l), reach = reaching(l, measured);
  const all = [deck.finding, wrist.finding, tip.finding, roomOnDeck(l), reach.finding, toolForWork(l)].filter((f) => f !== null);
  return {
    figures: { deck: deck.figure, wrist: wrist.figure, tip: tip.figure, ...reach.figure, weight: wholeWeight(l) },
    findings: [...all.filter((f) => f.level === 'stop'), ...all.filter((f) => f.level === 'care')],
  };
}

/** What is wrong with an arm, said of the base. */
const OF_BASE: Record<string, string> = { 'Too heavy': 'Carries too little', 'Too wide': 'Deck too small' };

/**
 * For a row in the parts list: a few words on why this pair doesn't work ("Too heavy", "Tips over", "Too wide"), or null.
 * In a list of bases, `row` 'base' leaves out what the arm can't lift: no other base would mend that.
 */
export function misfit(l: Loadout, row: 'base' | 'arm' = 'arm'): string | null {
  const found = [onBase(l).finding, row === 'arm' ? atWrist(l).finding : null, tipping(l).finding, roomOnDeck(l)];
  const short = found.find((f) => f?.level === 'stop')?.short ?? null;
  return short && row === 'base' ? OF_BASE[short] ?? short : short;
}
