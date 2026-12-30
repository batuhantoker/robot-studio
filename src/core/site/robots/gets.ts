/** How much of a part, or of what there is to do to each unit, gets done from where the robots stand. */
import type { Mate } from '../run/behaviour';
import { ORDER } from '../surface/finishes';
import { Finisher } from './cover/finisher';
import { AtLine } from './line/at-line';
import type { Task } from './line/task';
import type { AtWork } from './roles';

export type Lack = NonNullable<Task['lacks']>;

export interface Gets {
  does: Mate['does'];
  share: number;
  /** Of so many places, spots, strokes or panels. */
  of: number;
  /** What it would take to get to the rest, unless that is another place or a larger arm. */
  lacks?: Lack;
}

const AT_LINE: readonly Mate['does'][] = ['weld', 'fit', 'paint'];

const TOOLS: readonly (Lack | undefined)[] = ['nozzle', 'bolts', 'cups'];

/** What a tool is missing for comes first. That nobody can hold or lift the rest is only so where another place doesn't help any of them. */
function lackOf(all: readonly AtLine['gets'][]): Lack | undefined {
  const lacks = all.flatMap((gets) => (gets && gets.some < gets.all ? [gets.lacks] : []));
  return lacks.find((l) => TOOLS.includes(l)) ?? (lacks.every(Boolean) ? lacks[0] : undefined);
}

function onUnits(all: readonly AtLine[]): Gets[] {
  const known = all.map(({ gets, craft: { does } }) => ({ does, gets }));
  if (known.some(({ gets }) => !gets)) return [];
  return AT_LINE.flatMap((does) => {
    const some = known.flatMap((k) => (k.does === does ? [k.gets!] : [])), sum = (what: 'all' | 'some') => some.reduce((n, gets) => n + gets[what], 0), of = sum('all'), lacks = lackOf(some);
    return of ? [{ does, share: sum('some') / of, of, ...(lacks && { lacks }) }] : [];
  });
}

/** What becomes of it for each thing that those do to it who work there; nothing until that is known of all of them. */
export function getsOf(workers: readonly (AtWork | undefined)[]): Gets[] {
  const atLine = workers.filter((w) => w instanceof AtLine);
  if (atLine.length) return atLine.length < workers.length ? [] : onUnits(atLine);
  const coats = workers.flatMap((w) => (w instanceof Finisher && w.coat ? [{ coat: w.coat, finish: w.finish }] : []));
  if (coats.length < workers.length) return [];
  return ORDER.flatMap((does) => {
    const some = coats.filter((c) => c.finish.does === does), of = some[0]?.coat.length;
    return of ? [{ does, share: some[0].coat.filter((_, i) => some.some(({ coat, finish }) => coat[i] >= finish.enough)).length / of, of }] : [];
  });
}
