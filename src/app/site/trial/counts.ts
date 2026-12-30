/** What everything on a stage did in a run: added up from stretches as long as the stage's own counts reach back. */
import { called } from '../../../core/site/edit/change';
import type { Called } from '../../../core/site/products/words';
import type { State } from '../../../core/site/run/behaviour';
import { lastOn } from '../../../core/site/run/counts/covered';
import { isPerson } from '../../../core/site/run/counts/leads';
import { unitAt, unitOf } from '../../../core/site/run/counts/units';
import type { Plant } from '../../../core/site/run/plant';
import type { Work } from '../../../core/site/surface/work';
import { flowsOf } from '../../../ui/site/run/flows';

/** Minutes. */
export const STRETCH = 10;
const STATES: readonly State[] = ['works', 'waits', 'blocked', 'off'];

/** A thing, a person or a robot: shares of its time, how many left it, and what it says at the end. */
export interface Did extends Record<State, number> {
  id: string;
  name: string;
  parts: number;
  unit: Called;
  says: string;
  /** Where parts are worked on all over: what came of the last one that was done in that time. */
  last?: NonNullable<Work['last']>;
  /** At the end it doesn't get on: something is in its way, or out of its reach. */
  stuck?: true;
}

export interface Counted {
  /** What goes out, and how many an hour. */
  unit: Called;
  rate: number;
  came: number;
  went: number;
  turned: number;
  onTheWay: number;
  /** Seconds from in to out; null before one has gone out. */
  takes: number | null;
  robots: Did[];
  people: Did[];
  /** What parts go through, line by line. */
  things: Did[];
}

export class Counts {
  private minutes = 0;
  private rate = 0;
  private readonly all: Did[];
  private readonly before: Pick<Counted, 'came' | 'went' | 'turned'>;
  private readonly lastBefore: ReadonlyMap<string, Work['last']>;

  /** From now on. `robots` are their names, by their places. */
  constructor(private readonly plant: Plant, private readonly robots: ReadonlyMap<string, string>) {
    const { layout, layout: { items }, tally } = plant, { came, went, turned } = tally;
    this.before = { came, went, turned };
    const ids = [...robots.keys(), ...[...items].filter(([, p]) => isPerson(p)).map(([id]) => id), ...flowsOf(layout).flatMap((l) => l.ids)];
    this.all = ids.map((id) => ({ id, name: this.nameOf(id), unit: unitAt(layout, id), works: 0, waits: 0, blocked: 0, off: 0, parts: -tally.of(id).parts, says: '' }));
    this.lastBefore = new Map(ids.map((id) => [id, lastOn(plant, id)]));
  }

  nameOf = (id: string): string => this.robots.get(id) ?? (this.plant.layout.items.has(id) ? called(this.plant.layout.items.get(id)!.item) : id);

  /** So many more minutes have gone by. */
  add(minutes: number): void {
    const { tally } = this.plant, share = minutes / (this.minutes += minutes);
    this.rate += share * (tally.rate - this.rate);
    for (const did of this.all) {
      const of = tally.of(did.id, 60 * minutes);
      for (const state of STATES) did[state] += share * (of[state] - did[state]);
    }
  }

  end(): Counted {
    const { plant, plant: { tally, layout, layout: { items } }, before, rate, robots } = this;
    const went = tally.went - before.went, all = this.all.map((did): Did => {
      const { state, text = '', passing } = plant.says(did.id) ?? {}, last = lastOn(plant, did.id);
      return { ...did, parts: did.parts + tally.of(did.id).parts, says: text, ...(last && last !== this.lastBefore.get(did.id) && { last }), ...(state === 'blocked' && passing && { stuck: true }) };
    }), person = ({ id }: Did) => isPerson(items.get(id));
    return {
      unit: unitOf(layout),
      // The stage's own rate only fades once nothing goes out any more.
      rate: went && rate, came: tally.came - before.came, went, turned: tally.turned - before.turned, onTheWay: tally.onTheWay.length, takes: tally.takes,
      robots: all.filter((d) => robots.has(d.id)), people: all.filter(person), things: all.filter((d) => !robots.has(d.id) && !person(d)),
    };
  }
}
