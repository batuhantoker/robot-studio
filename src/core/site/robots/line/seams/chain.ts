/** What an arm does one after the other without backing off in between. */
import { paced } from '../../arm/pace';
import { joined } from '../../arm/path';
import type { Arm, Leg, Poses, Stop } from '../../arm/types';
import type { Held, Holding, Out } from './holding';

/** One thing it does, and where the arm is before and after it: the same for what is done on the spot. */
export interface Deed {
  i: number;
  from: Stop;
  to: Stop;
  /** From one to the other with its tool at work. */
  along?: Leg;
  /** Straight there from where the one before it ended, by these poses. */
  hop?: { after: Deed; leg: Leg; by: Poses };
}

/** A place on a row, and what leads from there to the one after it. */
export interface Step {
  at: Stop;
  leg: Leg;
  to: Stop;
}

/** All places on its row before one thing, the nearest first. */
export function before(deed: Deed): Step[] {
  const all: Step[] = [];
  for (let one = deed; one.hop; one = one.hop.after) {
    const { after, leg } = one.hop;
    all.push({ at: after.to, leg, to: one.from });
    if (after.along) all.push({ at: after.from, leg: after.along, to: after.to });
  }
  return all;
}

/** A pose where something begins or ends. The way out of there is only worked out when somebody asks for it: most of the time the arm goes straight on. */
class Knot implements Stop {
  readonly lean = 0;
  /** Its own way out; null where it has none. */
  private own?: Out | null;
  private way?: Out;

  /** `line` has all that are behind each other, and `on` leads from here to the next. */
  constructor(private readonly line: Knot[], private readonly pose: readonly number[], private readonly leaves: () => Out | null, public on: Poses = []) {}

  get out(): Poses {
    return (this.way ??= this.goes()).out;
  }

  get further(): Poses | undefined {
    return (this.way ??= this.goes()).further;
  }

  /** The way it gets out at the nearest of them that has one, and first along the others to there. */
  private goes(): Out {
    const { line } = this, here = line.indexOf(this);
    for (let far = 0; far < line.length; far++) for (const there of far ? [here - far, here + far] : [here]) {
      const knot = line[there], way = knot && (knot.own ??= knot.leaves());
      if (way) return { out: joined(there < here ? [...joined(...line.slice(there, here).map((k) => k.on))].reverse() : joined(...line.slice(here, there).map((k) => k.on)), way.out), further: way.further };
    }
    return { out: [this.pose] };
  }
}

/** The pieces of a run that hang together. */
export function chained(arm: Arm, holding: Holding, run: readonly Held[], stop: number): Deed[][] {
  const chains: Deed[][] = [];
  let line: Knot[] = [], last: Held | null = null;
  for (const held of run) {
    const { i, poses } = held, isLong = poses.length > 1, link: Poses | null = last && holding.links(last, held, stop), after = chains.at(-1)?.at(-1);
    if (!link) [line] = [[], chains.push([])];
    else line.at(-1)!.on = link;
    const from = new Knot(line, poses[0], () => holding.leaves(held, stop, false), isLong ? poses : []), to = isLong ? new Knot(line, poses.at(-1)!, () => holding.leaves(held, stop, true)) : from;
    line.push(from, ...(isLong ? [to] : []));
    chains.at(-1)!.push({ i, from, to, along: isLong ? paced(arm, poses, [], holding.pace) : undefined, hop: link && after ? { after, leg: paced(arm, link), by: link } : undefined });
    last = held;
  }
  return chains;
}

/** Spots of one row, these of them, in and out at the same end of it, the first or the `last`: every other one on the way there, the rest on the way back. */
export function thereAndBack(arm: Arm, row: readonly Deed[], some: readonly Deed[], last: boolean): Deed[] {
  const line = last ? [...some].reverse() : some, all: Deed[] = [];
  const by = (a: number, b: number): Poses => (a > b ? [...by(b, a)].reverse() : joined(...row.slice(a + 1, b + 1).map((d) => d.hop!.by)));
  for (const deed of [...line.filter((_, n) => n % 2 === 0), ...line.filter((_, n) => n % 2).reverse()]) {
    const after = all.at(-1), way = after && by(row.findIndex((d) => d.i === after.i), row.indexOf(deed));
    all.push({ ...deed, hop: way && { after, leg: paced(arm, way), by: way } });
  }
  return all;
}
