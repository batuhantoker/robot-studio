/** Who does the job of a robot: that hangs on what it wears, and on what it works at. */
import type { Layout } from '../layout';
import { isCraft } from '../line/crafts/all';
import type { Mate } from '../run/behaviour';
import type { Plant } from '../run/plant';
import { BOLTS, FITS, WELDS, type Wears } from '../surface/tools';
import type { Spot } from '../types';
import type { Arm } from './arm/types';
import { Brush } from './cover/brush';
import { Finisher } from './cover/finisher';
import type { JobSet } from './fields';
import type { AtLine } from './line/at-line';
import { ByLine } from './line/by-line';
import { ByFit } from './line/fit/by-fit';
import { Fitter } from './line/fit/fitter';
import { Sprayer } from './line/seams/sprayer';
import { Welder } from './line/seams/welder';
import type { Feet } from './line/task';
import { StandIn } from './work/stand-in';
import { Worker } from './work/worker';

/** One that carries things about, one that goes all over a part, or one that works on units. */
export type AtWork = Worker | Finisher | AtLine;

/** Somebody who does the job of a robot that hasn't come, and needs no arm for it. */
export type Hand = StandIn | Brush | ByLine | ByFit;

type OfLine = new (plant: Plant, key: string, set: JobSet, arm: Arm, feet: Feet, mates: () => readonly AtWork[], q?: readonly number[]) => AtLine;
const AT_LINE: Readonly<Partial<Record<Mate['does'], OfLine>>> = { weld: Welder, paint: Sprayer, fit: Fitter };

export const wornBy = ({ covers, welds, grip }: Arm): Wears | null => covers ?? (welds ? WELDS : grip.bolts ? BOLTS : grip.takes === 'top' ? FITS : null);

/** What somebody who wears that does to what stands still at an item; null where one has no use for the other. */
export function doesAt({ items }: Layout, on: unknown, wears: Wears | null): Mate['does'] | null {
  const kind = items.get(String(on))?.kind;
  if (!wears || !kind || (kind.stops ? !isCraft(wears.does) : !('wide' in wears))) return null;
  return wears.does;
}

/** What hangs on a conveyor only goes onto units, so there is no carrying it elsewhere. */
const isForLine = ({ items }: Layout, { from, on }: JobSet): boolean => !!(items.get(from)?.kind.brings || items.get(on)?.kind.stops);

/** Null where its tool has nothing to do. */
function roleOf(layout: Layout, job: JobSet, arm: Arm): typeof Worker | typeof Finisher | OfLine | null {
  const does = doesAt(layout, job.on, wornBy(arm));
  if (arm.welds || isForLine(layout, job)) return (does && AT_LINE[does]) ?? null;
  return arm.covers ? Finisher : Worker;
}

/** Why it has nothing to do. */
function lacks({ items }: Layout, { from, on }: JobSet): string {
  if (!items.get(from)?.kind.brings) return 'Its tool has nothing to do there';
  return items.get(on)?.kind.stops ? 'Its tool can’t hold such pieces' : 'Has no line to put pieces on';
}

/** Whether its job is still one for the same sort of worker. */
export const isStill = (one: AtWork, layout: Layout, job: JobSet, arm: Arm): boolean => one.constructor === roleOf(layout, job, arm);

/** The robot itself, once it has come. `others` are the rest of them that work there, and `feet` where those stand that do the same to units. A text says why it can't do anything there. */
export function employed(plant: Plant, key: string, job: JobSet, arm: Arm, others: () => readonly AtWork[], feet: Feet, q?: readonly number[]): AtWork | string {
  const Role = roleOf(plant.layout, job, arm);
  if (!Role) return lacks(plant.layout, job);
  if (Role === Worker) return new Worker(plant, key, job, arm, () => others().filter((w) => w instanceof Worker), others, q);
  if (Role === Finisher) return new Finisher(plant, key, job, arm, () => others().filter((w) => w instanceof Finisher), others, q);
  return new (Role as OfLine)(plant, key, job, arm, feet, others, q);
}

/** Somebody who stands in for it; `brushes` are those who go all over parts as well. */
export function standIn(plant: Plant, key: string, { at, entry }: { at: Spot; entry?: string }, job: JobSet, wears: Wears | null, feet: Feet, brushes: Brush[]): Hand {
  const does = doesAt(plant.layout, job.on, wears);
  if (does === 'fit') return new ByFit(plant, key, job, feet, wears === BOLTS);
  if (does && isCraft(does) && plant.layout.items.get(job.on)!.kind.stops) return new ByLine(plant, key, job, does, feet);
  if (!does || !wears || !('wide' in wears)) return new StandIn(plant, key, at, isForLine(plant.layout, job) ? { ...job, from: '' } : job, entry);
  const brush: Brush = new Brush(plant, key, at, job, wears, () => brushes.filter((b) => b !== brush));
  brushes.push(brush);
  return brush;
}
