/**
 * What holds a line up. From where parts wait it goes on to the first thing that isn't held up itself, and names that one only
 * when it is as busy as it can be. Conveyors that merely creep say that they run, so they are judged by how close parts follow.
 */
import { GAP } from '../../belts/parts/ride';
import { end } from '../../layout';
import type { Plant } from '../plant';
import { type Lead, type Leads, isMachine, isStorage, isTended, jobOf, reached } from './leads';
import { isEnd } from './tally';

export interface Holdup {
  /** What sets the pace, several where parts part ways, and the seconds a part that makes; none when it can't be told. */
  by: string[];
  every: number | null;
  /** Then this is where parts wait: in front of one thing, or at the end of another. */
  before?: string;
  after?: string;
  /** Somebody on the way there isn't held up yet, so that what waits at the start waits for them. */
  yet?: boolean;
}

/** Held up for more than this share of its time. */
export const HELD = 0.2;
/** What has changed is soon forgotten: in the last minute, or for as long as a few parts take, it has to be so at least half as much. */
const RECENT = 60, FEW = 3;
/** Busy for so much of its time, a thing or a person sets the pace. Of a machine and the person at it, who take turns, it is the machine if it has so much of the time. */
const FULL = 0.9, TURN = 0.3;
/** Parts follow each other this closely on a conveyor that takes no more, as a share of the closest they could; if it is so little quicker than a machine before it that turns some down, either may be the slower one. */
const CLOSE = 0.96, NEAR = 0.8;
/** What makes parts stop has the conveyor or the person before it stand for at least this share. */
const STANDS = 0.03;
/** What is counted at two places is the same up to this share. */
export const APART = 0.03;
/** Parts gather where far fewer leave than come; or, where one is there all the time and has been for so long (s) that it is no passing crowd, no more. */
const FEWER = 0.85, NONE = 0.02, STAYS = 300;

const UNKNOWN: Holdup = { by: [], every: null };

/** What counts as still being so (s); `start` is where the parts come in. */
const lately = ({ tally }: Plant, start: string): number => Math.max(RECENT, FEW * (tally.of(start).every ?? 0));

/** The share of its time a thing is held up in the last ten minutes, if it still is. */
export const blocked = (plant: Plant, id: string, start: string): number => Math.min(plant.tally.of(id).blocked, 2 * plant.tally.of(id, lately(plant, start)).blocked);

/** The ways on that parts take. Where only those go that were turned down, or none has yet, no other gets round what holds them up. */
const taken = ({ tally }: Plant, all: readonly Lead[]): readonly Lead[] => all.filter(({ to }) => tally.sound(to) > 0);

export function holdup(plant: Plant, on: Leads, start: string): Holdup {
  const { tally, layout, layout: { items, from: joints } } = plant, seen = new Set<string>(), still = lately(plant, start);
  // What holds the start up for less than that is held up no more than it.
  const most = blocked(plant, start, start), held = (id: string) => blocked(plant, id, start) > (most > STANDS ? Math.min(most, HELD) : HELD);
  /** Whether these, who take turns, are as busy as they can be. */
  const busy = (...ids: string[]) => [undefined, still].every((seconds) => ids.reduce((sum, id) => sum + tally.of(id, seconds).works, 0) > FULL);
  const sure = (id: string, every = tally.of(id).every): Holdup => ({ by: [id], every });

  /** How close parts follow each other on a conveyor, 1 being end to end; or would, if all that leave the thing `by` came on it. */
  const closeness = (id: string, by = id): number => {
    const { speed } = items.get(id)!.it.set, { every } = tally.of(by);
    return typeof speed === 'number' && every ? (tally.of(id).long + GAP) / speed / every : 0;
  };

  /** Where a thing sends parts on by itself, and whether they meet there or part ways. */
  const onward = (id: string): { to?: string; crossing: boolean } => {
    const all = on.get(id)!.filter(({ by }) => !by), used = taken(plant, all), [first, ...more] = used.length ? used : all;
    return { to: first?.to, crossing: more.length > 0 || items.get(id)!.ports.filter((p) => joints.has(end(id, p.id))).length > 1 };
  };

  /** Of what follows end to end, the one that takes no more. `from` is who or what brings parts to the first. */
  const full = (from: string, first: string): string | null => {
    const line = new Set<string>(), stops: string[] = [];
    let best: string | null = null, most = CLOSE, free = true;
    for (let id: string | undefined = first, before = from; id && !line.has(id);) {
      // What a machine turns down leaves gaps on the conveyor behind it, however slow that is.
      const close = closeness(id, stops[0]), { to, crossing } = onward(id);
      line.add(id);
      if (close > most) [best, most] = [id, close + 1 - CLOSE];
      // A machine that parts ride through seems busy, too, while it creeps along behind a slower conveyor, or a crossing that is never empty.
      if (stops.length && ((close > NEAR && tally.turnsDown(stops[0])) || (crossing && tally.of(id, still).waits <= STANDS))) free = false;
      // What comes after a crossing says nothing about what waits here.
      if (crossing) break;
      if (isMachine(items.get(id)!) && busy(id) && tally.of(before).blocked > STANDS) stops.push(id);
      [before, id] = [id, to];
    }
    return best ?? (free && stops.length === 1 ? stops[0] : null);
  };

  /** What a person brings on: it is the machine they load, their own hands, or the place they bring it to. */
  const carried = (at: string, { to }: Lead, by: string): Holdup => {
    const next = on.get(to)!.filter((l) => l.by === by || isStorage(items.get(to)!)), beyond = next.length ? follow(to, next) : null;
    const tended = [to, at].find((id) => isTended(items.get(id)!)), slow = tended === to ? null : full(by, to), turns = !!tended && busy(tended, by);
    const further = beyond?.by.length ? beyond : slow ? sure(slow) : null, waits = further?.by.some((id) => id === by || id === tended) || blocked(plant, by, start) > STANDS;
    if (further) return waits ? further : { ...further, yet: true };
    if (tended && (busy(tended) || (turns && !busy(by) && tally.of(tended).works > TURN))) return sure(tended);
    // Every part goes twice through the hands of someone who works on it at a place, and once through that place.
    const own = String(jobOf(layout, by).at ?? '');
    if (busy(by) || turns) return sure(by, tally.of(tended ?? (items.has(own) ? own : by)).every);
    if (beyond && held(by)) return beyond;
    return tally.of(to).waits > 0.5 && !held(by) ? { ...UNKNOWN, after: at } : { ...UNKNOWN, before: to };
  };

  const judge = (at: string, lead: Lead): Holdup => {
    if (lead.by) return carried(at, lead, lead.by);
    const slow = full(at, lead.to) ?? (at === start && closeness(at) > CLOSE ? at : null);
    if (slow) return sure(slow);
    const beyond = blocked(plant, lead.to, start) > STANDS ? follow(lead.to, on.get(lead.to)!) : null;
    if (beyond?.by.length) return beyond;
    return at === start ? UNKNOWN : tally.of(lead.to).waits > 0.5 ? { ...UNKNOWN, after: at } : { ...UNKNOWN, before: lead.to };
  };

  const follow = (at: string, all: readonly Lead[]): Holdup => {
    if (seen.has(at)) return UNKNOWN;
    if (isEnd(items.get(at)!)) return { ...UNKNOWN, before: at };
    seen.add(at);
    const stopped = all.filter(({ to, by }) => held(to) || (by && held(by))), open = taken(plant, all.filter((l) => !stopped.includes(l)));
    const found = (stopped.length ? stopped : open.length ? open : all).map((lead) => (held(lead.to) ? follow(lead.to, on.get(lead.to)!) : judge(at, lead)));
    // While another way is open it isn't sure that this one holds the parts up.
    if (stopped.length && open.length) {
      const [{ by, before = by[0], after }] = found;
      return { ...UNKNOWN, before: before ?? (after || at === start ? undefined : at), after };
    }
    if (found.length === 1) return found[0];
    if (!found.length || found.some((f) => !f.by.length)) return { ...UNKNOWN, after: at };
    const by = [...new Set(found.flatMap((f) => f.by))], paces = by.map((id) => found.find((f) => f.by.includes(id))!.every);
    return { by, every: paces.every((s) => s) ? 1 / paces.reduce((sum: number, s) => sum + 1 / s!, 0) : null };
  };
  return follow(start, on.get(start) ?? []);
}

/** What parts gather in front of, further on than where they come in: the last such thing on their way, when it is certain what holds it up. */
export function gathers(plant: Plant, on: Leads): Holdup | null {
  const { tally } = plant, feeds = new Map<string, string[]>();
  for (const [id, all] of on) for (const { to } of all) feeds.set(to, [...(feeds.get(to) ?? []), id]);
  const slow = [...feeds].filter(([id, from]) => {
    if (tally.of(id).gaps < FEW || blocked(plant, id, from[0]) <= HELD) return false;
    // How many come from where parts part ways, or some are turned down, isn't known.
    const known = from.every((x) => taken(plant, on.get(x)!).length < 2 && !tally.turnsDown(x)), come = from.reduce((sum, x) => sum + tally.flow(x), 0), leave = tally.flow(id);
    return (known && leave < FEWER * come) || ((!known || leave < (1 + APART) * come) && tally.of(id, STAYS).waits < NONE);
  }).map(([id]) => id);
  for (const id of slow) {
    const found = reached(on, id).some((x) => x !== id && slow.includes(x)) ? null : holdup(plant, on, id);
    if (found?.by.length) return found;
  }
  return null;
}
