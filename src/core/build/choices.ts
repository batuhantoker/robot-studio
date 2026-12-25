/** A build with another part in it, whether that part works there, and a partner for a part that has none. */
import { workOf } from '../purpose/work';
import { checkBuild, misfit } from './checks/check';
import type { Loadout } from './checks/types';
import { armPart, basePart } from './parts/table';
import { onDeck } from './place';
import { HEAVY, type RobotBuild } from './recipe';

export type Part = 'base' | 'arm' | 'tool';

/** What the numbers in `parts` don't say. */
export interface PartsInfo {
  name(id: string): string;
  maker(id: string): string;
  /** A tool on this arm (kg, m); zeros for a bare flange and for a gripper of the arm's own. */
  tool(arm: string, kind: RobotBuild['tool']): Loadout['tool'];
  /** The arm has a gripper of its own, or takes one. */
  grips(arm: string): boolean;
  /** Its end is free for a tool. */
  takes(arm: string): boolean;
}

/** What a new robot is asked to lift (kg), and how far its arm goes from the usual spot to the middle between the wheels or feet: the first that works. */
const FIRST_LOADS = [1, 0.5, 0.2, 0.1];
const FIRST_PLACES = [0, 0.5, 1];
const BARE = { kg: 0, length: 0 };

/** What the checks judge; null while a part isn't known. */
export function loadoutOf(b: RobotBuild, info: PartsInfo): Loadout | null {
  const base = basePart(b.base), arm = armPart(b.arm);
  if (!base || !arm) return null;
  return { base, arm, at: b.at, tool: info.tool(b.arm, b.tool), load: b.load, names: { base: info.name(b.base), arm: info.name(b.arm) }, work: workOf(b, info) };
}

/** The build changed, its arm still on the deck and its load one that a link can carry. */
export function changed(b: RobotBuild, patch: Partial<RobotBuild>): RobotBuild {
  const all = { ...b, ...patch }, next = { ...all, load: Math.min(all.load, HEAVY) }, base = basePart(next.base), arm = armPart(next.arm);
  return base && arm ? { ...next, at: onDeck(base.deck, arm.foot.radius, next.at) } : next;
}

/** Why this build's `part` doesn't work with the others, in a few words. */
export function whyNot(b: RobotBuild, part: Part, info: PartsInfo): string | null {
  const l = loadoutOf(b, info);
  if (!l) return null;
  if (part !== 'tool') return misfit(l, part);
  // What is wrong without any tool isn't the tool's fault.
  return misfit({ ...l, tool: BARE }) ? null : misfit(l);
}

/** How much won't work, or can't be told because a figure is missing; then how much there is to say at all. */
function troubles(b: RobotBuild, info: PartsInfo): [number, number] {
  const l = loadoutOf(b, info);
  if (!l) return [Infinity, 0];
  const { findings } = checkBuild(l), figures = [l.base.rating?.mass, l.base.rating?.payload, l.arm.rating?.mass, l.arm.rating?.payload];
  return [findings.filter((f) => f.level === 'stop').length + figures.filter((v) => v == null).length, findings.length];
}

/** A base's length, an arm's reach (m). */
const sizeOf = (id: string): number => {
  const span = basePart(id)?.deck.span;
  return span ? span[0] + span[1] : armPart(id)?.foot.reach ?? 0;
};

/** In steps of a factor of 1.4: 0 for two of about one size. */
const apart = (one: number, other: number): number => Math.round(Math.abs(2 * Math.log2(one / other)));

function firstTries(base: string, arm: string): RobotBuild[] {
  const along = basePart(base)?.deck.stance.map(([x]) => x) ?? [0], balanced = (Math.min(...along) + Math.max(...along)) / 2;
  return FIRST_LOADS.flatMap((load) => FIRST_PLACES.map((share) =>
    changed({ base, arm, tool: 'parallel', at: { x: 0, y: 0, yaw: 0 }, load }, { at: { x: share * balanced, y: 0, yaw: 0 } })));
}

const compare = (a: number[], b: number[]): number => a.map((v, i) => v - b[i]).find((d) => d !== 0) ?? 0;

/**
 * A robot of `own` and the best of `others` for it: as little as possible wrong with the two, an arm that can hold something, the
 * same maker, about one size. Of equals the first in the list; null when there is none.
 */
export function pairUp(own: string, others: string[], info: PartsInfo): RobotBuild | null {
  const ranked = others.flatMap((other) => {
    const [base, arm] = basePart(own) ? [own, other] : [other, own];
    const pair = [Number(!info.grips(arm)), Number(info.maker(base) !== info.maker(arm)), apart(sizeOf(other), sizeOf(own))];
    return firstTries(base, arm).map((build, i) => ({ build, rank: [...troubles(build, info), ...pair, i] }));
  });
  return ranked.sort((a, b) => compare(a.rank, b.rank))[0]?.build ?? null;
}
