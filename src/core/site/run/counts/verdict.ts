/** What to say about a site at work: what it lacks, or what holds it up. The first that is true, and never more than is known. */
import { stuck } from '../../check/stuck';
import { waysOn } from '../../edit/lines/joined';
import type { Plant } from '../plant';
import { finishers, holders, lacking, taking } from './covered';
import { duration } from './duration';
import { isEnd, isStart } from './ends';
import { APART, HELD, type Holdup, blocked, gathers, holdup } from './holdup';
import { type Leads, isPerson, isSomeone, isStorage, isTended, jobOf, leads, reached } from './leads';
import { inUnits } from './units';

/** Words, and the names in them: of a thing on the site, or of one to put there. */
export type Word = string | { thing: string } | { name: string };

export interface Verdict {
  words: Word[];
  /** A machine that wants an operator. */
  operator?: string;
}

/** Where parts come from, what is held up when there is no room for them, and for which share of its time it may be. */
interface Source {
  id: string;
  waits: string;
  least: number;
}

/** Parts in makes up for nothing: held up for more than this share, it brings less than it could. Below the second one it could bring more. */
const LATE = 0.05, NEVER = 0.01;
/** Fewer go out than come in below this share; and with something standing, so many have to have left before anything can be said. */
const FEWER = 0.95, ENOUGH = 6;
/** What goes out can't be compared with what several things bring when it may be off by this share. */
const UNSURE = 0.2;
/** A part that has stood for most of this time (s) isn't on its way. */
const SOON = 60;
const IN = { name: 'Parts in' }, OUT = { name: 'Parts out' };

/** What parts are brought to. */
const fedBy = (ways: Leads): Set<string> => new Set([...ways.values()].flat().map(({ to }) => to));

/** Parts in, storage that people take from, and what only a robot brings parts to. */
function sourcesOf(plant: Plant, ways: Leads): Source[] {
  const { layout: { items }, tally } = plant, fed = fedBy(ways);
  return [...items].flatMap(([id, p]): Source[] => {
    if (isStart(p)) return [{ id, waits: id, least: LATE }];
    if (fed.has(id)) return [];
    if (isStorage(p)) return plant.on(id).length ? ways.get(id)!.map(({ by }) => ({ id, waits: by ?? id, least: HELD })) : [];
    return tally.hasRobot(id) ? [{ id, waits: id, least: HELD }] : [];
  });
}

/** What parts wait for. */
const waitsFor = ({ layout: { items } }: Plant, id: string): Word[] => [isSomeone(items.get(id)) ? 'Parts wait for ' : 'Parts wait in front of ', { thing: id }, '.'];

/** Where parts stand that have no way on. */
function waitsAt({ layout: { items } }: Plant, id: string): Word[] {
  const p = items.get(id);
  if (!p || isPerson(p)) return [{ thing: id }, ' waits for room.'];
  return [p.ports.some(({ way }) => way === 'out') ? 'Parts wait at the end of ' : 'Parts wait in ', { thing: id }, '.'];
}

/** What to do about parts that come to an end at a thing, or go round for ever. */
function wayOut({ layout }: Plant, at: string | undefined, idle: string | undefined): Word[] {
  if (idle) return ['No way leads ', ...(at ? ['from ', { thing: at }, ' '] : []), 'to ', { thing: idle }, '.'];
  if (!at) return ['No way leads to ', OUT, '.'];
  if (isStorage(layout.items.get(at)!)) return ['Parts end on ', { thing: at }, '.'];
  return ['Put ', OUT, waysOn(layout, at).some((w) => w.port) ? ' at the free end of ' : ' next to ', { thing: at }, '.'];
}

/** Parts that can't leave, by what conveyors and people do; where a robot has a hand in it, it isn't known. */
function shut(plant: Plant, ways: Leads, sources: readonly Source[]): Verdict | null {
  const { layout, tally } = plant, { items } = layout, all = sources.map(({ id }) => ({ id, way: reached(ways, id) }));
  const bad = all.filter(({ way }) => !way.some((id) => isEnd(layout, id) || tally.hasRobot(id)));
  if (!bad.length) return null;
  const [{ id, way }] = bad, at = way.find((x) => !ways.get(x)!.length && !isSomeone(items.get(x))) ?? way.find((x) => waysOn(layout, x).length);
  const idle = [...items].find(([x]) => isEnd(layout, x) && !all.some((a) => a.way.includes(x)))?.[0];
  const some: Word[] = ['What ', { thing: id }, ' brings can’t leave. '], none = `Nothing leaves ${tally.went ? 'any more' : 'yet'}. `;
  return { words: [...(bad.length < all.length ? some : [none]), ...wayOut(plant, at, idle)] };
}

/** Who can't get on, or what won't take the parts that stand before it, as the list of problems says it. */
function trouble(plant: Plant, ways: Leads, sources: readonly Source[]): Verdict | null {
  const all = new Set([...sources.flatMap((s) => reached(ways, s.id)), ...finishers(plant)]);
  const found = stuck(plant).find(({ words: [who] }) => typeof who === 'object' && all.has(who.id) && plant.tally.of(who.id, SOON).blocked > 0.5);
  return found ? { words: found.words.map((w) => (typeof w === 'string' ? w : { thing: w.id })) } : null;
}

/** Before a part has left. */
function first(plant: Plant): Verdict | null {
  const { tally, goods } = plant, [id] = tally.onTheWay, at = id && goods.get(id)?.on;
  if (tally.went) return null;
  if (at && plant.says(at)?.state !== 'works' && tally.of(at, SOON).blocked > 0.5) return { words: waitsAt(plant, at) };
  return { words: [tally.turned ? 'Every part so far was turned down.' : 'The first part is on its way.'] };
}

const endsOf = ({ layout }: Plant, ways: Leads, from: readonly string[]): string[] =>
  [...new Set(from.flatMap((id) => reached(ways, id)))].filter((id) => isEnd(layout, id));

/** Where parts have gone out that weren't turned down. */
const outlets = ({ layout, tally }: Plant): string[] => [...layout.items.keys()].filter((id) => isEnd(layout, id) && tally.of(id).parts && tally.sound(id));

/** Where the parts come in that get to what holds them up. */
const feeding = (ways: Leads, sources: readonly Source[], { by }: Holdup): string[] => [...new Set(sources.map(({ id }) => id))].filter((id) => reached(ways, id).some((x) => by.includes(x)));

/** Whether all parts pass these, and go on at their pace: else they have another way, or something further on is slower still. */
function rules(plant: Plant, ways: Leads, sources: readonly Source[], held: Holdup): boolean {
  const { tally, layout, layout: { items } } = plant, { by, every } = held, own = feeding(ways, sources, held), ends = outlets(plant);
  const past = reached(ways, own.filter((id) => !by.includes(id)), (l) => by.includes(l.to) || by.includes(l.by ?? '')), used = (id: string) => ends.includes(id) || (tally.hasRobot(id) && tally.of(id).parts > 0);
  if (past.some((id) => used(id) && !by.includes(id)) || !endsOf(plant, ways, own).some((id) => tally.of(id).gaps)) return false;
  // Behind the first place where others join, or where something is turned down, it is another pace.
  const others = new Set(sources.filter(({ id }) => !own.includes(id)).flatMap(({ id }) => reached(ways, id))), stops = (id: string) => tally.turnsDown(id) || ways.get(id)!.some(({ to }) => others.has(to));
  const first = by.flatMap((id) => (isSomeone(items.get(id)) ? [...ways.values()].flat().filter((l) => l.by === id).map(({ to }) => to) : id));
  const last = reached(ways, first, (_, id) => stops(id)).filter((id) => isEnd(layout, id) || stops(id)), sum = (of: (id: string) => number) => last.reduce((all, id) => all + of(id), 0);
  // Those that work side by side send their parts in bunches, so that what goes on is off by one for each more. While that is much, nothing can be told.
  const goes = sum((id) => tally.flow(id)) * (every ?? 0), off = APART + ((by.length - 1) * goes) / sum((id) => tally.of(id).gaps);
  return off < UNSURE && goes >= 1 - off;
}

/** What holds parts up, and with it what does so on lines of their own: only all of that together sets the pace. */
function together(plant: Plant, ways: Leads, sources: readonly Source[], found: Holdup, more: readonly Holdup[]): Holdup {
  const sure = (h: Holdup) => !!h.every && h.by.length > 0 && rules(plant, ways, sources, h), own = (h: Holdup) => feeding(ways, sources, h), nth = (h: Holdup) => sources.findIndex(({ id }) => own(h).includes(id));
  const all = more.reduce((kept, h) => (sure(h) && !kept.some((k) => own(k).some((id) => own(h).includes(id))) ? [...kept, h] : kept), [found]).sort((a, b) => nth(a) - nth(b));
  const sum: Holdup = { by: all.flatMap(({ by }) => by), every: 1 / all.reduce((n, { every }) => n + 1 / every!, 0) };
  return all.length > 1 && sure(found) && sure(sum) ? sum : found;
}

/** Who waits for what sets the pace. */
function waitFor([first, ...more]: readonly string[], what: 'it' | 'them'): Word[] {
  if (!first) return [];
  if (!more.length) return [' ', { thing: first }, ` waits for ${what}.`];
  return [' ', { thing: first }, ...(more.length > 1 ? [` and ${more.length} more`] : [' and ', { thing: more[0] }]), ` wait for ${what}.`];
}

/** What keeps parts from coming in as fast as they could, or from going out as fast as they come. */
function pace(plant: Plant, ways: Leads, sources: readonly Source[]): Verdict | null {
  const { layout: { items }, tally } = plant;
  // Room comes to Parts in by fits and starts, so what stands right behind it tells as well whether it is still held up.
  const share = ({ id, waits, least }: Source) => Math.min(tally.of(waits).blocked, Math.max(...[waits, ...ways.get(id)!.map(({ to }) => to)].map((x) => blocked(plant, x, id)))) - least;
  // The first that is held up, unless another one is far more.
  const lates = sources.filter((s) => share(s) > 0), late = lates.find((s) => share(s) >= Math.max(...lates.map(share)) / 2);
  const here = late ? holdup(plant, ways, late.id) : null, later = gathers(plant, ways), all = (h: Holdup) => rules(plant, ways, sources, h);
  const last = later && (!here || (later.by.join() !== here.by.join() && all(later))) ? later : here;
  if (!last) return null;
  const found = together(plant, ways, sources, last, lates.map(({ id }) => holdup(plant, ways, id)));
  const { by, every } = found, before = found.before ?? (all(found) ? undefined : by[0]);
  if (before) return isStart(items.get(before)) ? null : { words: waitsFor(plant, before) };
  if (found.after) return { words: waitsAt(plant, found.after) };
  if (!by.length) return { words: ['The line is full. ', ...(late ? [{ thing: late.waits }, ' waits for room.'] : [])] };
  const names = by.flatMap((thing, i): Word[] => [...(i ? [i < by.length - 1 ? ', ' : ' and '] : []), { thing }]), many = by.length > 1, who = many || isPerson(items.get(by[0]));
  // Parts that never come there go out as well, at another pace.
  const fed = fedBy(ways), ends = outlets(plant), alone = !holders(plant).length && [...items.keys()].filter((id) => !fed.has(id) && tally.of(id).left).map((id) => reached(ways, id)).every((way) => way.some((x) => by.includes(x)) || !way.some((x) => ends.includes(x)));
  const waiting = found === here && !found.yet ? lates.filter(({ id, waits }) => !by.includes(waits) && reached(ways, id).some((x) => by.includes(x))).map(({ waits }) => waits) : [];
  return { words: [...names, ` ${many ? 'set' : 'sets'} the pace${alone ? '' : ` of ${who ? 'their' : 'its'} line${many ? 's' : ''}`}: `, `${duration(every!)} a part.`, ...waitFor(waiting, who ? 'them' : 'it')] };
}

/** Nothing holds the parts up; they may still gather somewhere. */
function flows(plant: Plant, ways: Leads, sources: readonly Source[]): Verdict {
  const { tally, layout: { items } } = plant, ends = outlets(plant);
  // What has let nothing out yet isn't to be counted, and the fewer have left, the less the time between them says.
  const ids = [...new Set(sources.map(({ id }) => id))].filter((id) => reached(ways, id).some((x) => ends.includes(x))), gaps = ends.reduce((sum, id) => sum + tally.of(id).gaps, 0);
  const come = ids.reduce((sum, id) => sum + tally.flow(id), 0), go = endsOf(plant, ways, ids).reduce((sum, id) => sum + tally.flow(id) * tally.sound(id), tally.lost);
  if (go < FEWER * come * (1 - 1 / (Math.max(1, gaps) + 1))) return { words: ['More parts come in than go out.'] };
  const stands = [...items].some(([id, p]) => p.ports.length && tally.of(id).blocked > HELD);
  if (gaps < (stands ? ENOUGH : 2)) return { words: [tally.went > 1 ? 'The first parts are out.' : 'The first part is out.'] };
  const more = sources.every(({ waits }) => tally.of(waits).blocked < NEVER), [one, two] = sources;
  return { words: ['Everything keeps up.', ...(!more ? [] : !two && one.id === one.waits ? [' ', { thing: one.id }, ' could bring more.'] : [' More parts could come in.'])] };
}

function found(plant: Plant): Verdict {
  const { layout, tally } = plant, ways = leads(layout), sources = sourcesOf(plant, ways), things = [...layout.items], held = holders(plant).length > 0;
  if (!sources.length && !held) return { words: [`Nothing comes in ${tally.came ? 'any more' : 'yet'}. Put `, IN, ' at the start of a belt.'] };
  const loaded = new Set([...ways.values()].flat().map(({ to }) => to)), empty = things.find(([id, p]) => isTended(p) && !loaded.has(id) && !tally.hasRobot(id))?.[0];
  if (empty) return { words: ['Nobody loads ', { thing: empty }, '.'], ...(![...ways.keys()].some((id) => jobOf(layout, id).at === empty) && { operator: empty }) };
  const wrong = shut(plant, ways, sources) ?? trouble(plant, ways, sources) ?? lacking(plant);
  return wrong ?? (sources.length ? first(plant) ?? pace(plant, ways, sources) ?? flows(plant, ways, sources) : taking(plant));
}

export function verdict(plant: Plant): Verdict {
  const { words, ...more } = found(plant);
  return { words: inUnits(plant.layout, words), ...more };
}
