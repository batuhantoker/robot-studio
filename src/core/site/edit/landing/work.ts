/** What people do: at which machine or bench they work, where they take things from and where they bring them. */
import { out } from '../../frames';
import { GOODS, type GoodId } from '../../goods';
import type { Kind, Solid } from '../../kind';
import type { Layout, Placed } from '../../layout';
import { PERSON } from '../../people/person';
import { Plant } from '../../run/plant';
import type { Item, Settings, Spot } from '../../types';
import { joined } from '../lines/joined';
import { type Robots, freeSpot, isClear, obstacles } from '../place';
import { allFree } from './ends';
import { bringsOf, upTo } from './machine';

/** From an end this near to where someone works they take things, and to one they bring them, before they walk further (m). */
const CLOSE = 3;

type Stop = 'from' | 'at' | 'to';

const far = (a: { x: number; y: number }, b: { x: number; y: number }): number => Math.hypot(a.x - b.x, a.y - b.y);

/** By one figure, and those that are alike in it by the next, the least first. */
const inOrder = <T>(all: readonly T[], ...by: ((t: T) => number)[]): T[] =>
  all.map((t) => ({ t, n: by.map((f) => f(t)) })).sort((a, b) => a.n.map((v, i) => v - b.n[i]).find((d) => d !== 0) ?? 0).map(({ t }) => t);

const people = ({ items }: Layout): Placed[] => [...items.values()].filter((p) => p.kind.group === 'people');

/** Whether someone other than `me` has it as one of their stops already. */
const has = (layout: Layout, stop: Stop, id: string, me?: string): boolean => people(layout).some((p) => p.item.id !== me && p.it.set[stop] === id);

/** The things that can be one of someone's stops. */
function choices(layout: Layout, kind: Kind, stop: Stop): Placed[] {
  const field = kind.fields[stop];
  return field?.type === 'item' ? [...layout.items.values()].filter((p) => field.takes(p.kind) && p.kind.group !== 'people') : [];
}

const isGood = (what: string | null | undefined): what is GoodId => !!what && what in GOODS;

/** What can be taken from it: what lies there from the start, or comes to the end of its line. */
function gives(layout: Layout, p: Placed): GoodId[] {
  const comes = p.ports.length ? upTo(layout, p.item.id).map(bringsOf) : (p.kind.stock?.(p.it) ?? []).map((g) => g.what);
  return [...new Set(comes)].filter(isGood);
}

/** Whether a good like this one can be set down on it as it is when the site starts. */
function takesIn({ item, kind }: Placed, what: GoodId): boolean {
  if (kind.takes && !kind.takes.includes(what)) return false;
  const plant = new Plant({ id: item.id, name: '', items: [item] }), good = plant.make(what, item.id, { x: 1e3, y: 0, z: 0, yaw: 0 });
  plant.move(good, null);
  return plant.places(good, item.id).length > 0;
}

/** The places people work at it, on the stage, the best first. */
const placesAt = ({ item, kind, it }: Placed): Spot[] => (kind.stands?.(it) ?? []).map((s) => out(item.at, s));

const body = (at: Spot): Solid => ({ part: 'person', shape: 'drum', at: { ...at, z: 0 }, size: [2 * PERSON.r, 2 * PERSON.r, PERSON.tall] });

/** Where someone who works at it stands to begin with: at the first place that nobody has yet and nothing stands on, else near it. */
function standsBy(layout: Layout, robots: Robots, p: Placed, me?: string): Spot | null {
  const all = placesAt(p), others = people(layout).filter((o) => o.item.id !== me), things = obstacles(layout, robots, [], new Set(people(layout).map((o) => o.item.id)));
  const free = all.find((s) => !others.some((o) => far(o.item.at, s) < 2 * PERSON.r) && isClear([body(s)], things));
  return free ?? (all.length ? freeSpot(layout, robots, { solids: [body({ x: 0, y: 0, yaw: 0 })] }, all[0], undefined, true) : null);
}

/** The machine or bench someone works at: what is picked, else the nearest machine nobody works at, those first that can't do without, else the nearest bench. */
function machineFor(layout: Layout, kind: Kind, near: Spot, picked: readonly string[], me?: string): Placed | undefined {
  const all = choices(layout, kind, 'at'), chosen = picked.flatMap((id) => all.find((p) => p.item.id === id) ?? [])[0];
  const free = all.filter((p) => p.kind.group !== 'machines' || !has(layout, 'at', p.item.id, me));
  return chosen ?? inOrder(free, (p) => (p.kind.group !== 'machines' ? 2 : p.ports.length ? 1 : 0), (p) => Number(has(layout, 'at', p.item.id, me)), (p) => far(p.item.at, near))[0];
}

/** The nearest of `all` to where they work that will do: an end of a conveyor close by that nothing joins, else something that stands about, and to bring things to also an end further away. */
function stopAt(layout: Layout, all: readonly Placed[], stop: 'from' | 'to', work: Spot, fits: (p: Placed) => boolean): string | undefined {
  const free = new Map(allFree(layout, stop === 'from' ? 'out' : 'in').map((e) => [e.id, e.at])), stops = all.flatMap((p) => {
    const at = p.ports.length ? free.get(p.item.id) : p.kind.group === 'storage' ? p.item.at : undefined, by = at && far(at, work);
    return by === undefined || (p.ports.length && by > CLOSE && stop === 'from') ? [] : [{ p, by, later: Number(!p.ports.length || by > CLOSE) }];
  });
  return stops.sort((a, b) => a.later - b.later || a.by - b.by).find(({ p }) => fits(p))?.p.item.id;
}

/** Where someone who works at a machine takes things from and brings them; what is in `had` stays. A machine on a line feeds itself. */
function tends(layout: Layout, kind: Kind, machine: Placed, work: Spot, had: Settings): Settings {
  if (machine.ports.length) return {};
  const { takes } = machine.kind, others = (stop: Stop) => choices(layout, kind, stop).filter((p) => p !== machine);
  const from = had.from || stopAt(layout, others('from'), 'from', work, (p) => !!p.ports.length || gives(layout, p).some((g) => !takes || takes.includes(g)));
  const source = typeof from === 'string' ? layout.items.get(from) : undefined, line = source?.ports.length ? joined(layout, [source.item.id]) : new Set([source?.item.id]);
  const what = takes?.[0] ?? (source && gives(layout, source)[0]);
  const to = had.to || stopAt(layout, others('to').filter((p) => !line.has(p.item.id)), 'to', work, (p) => !what || takesIn(p, what));
  return { ...(from && { from }), ...(to && { to }) };
}

/** From the nearest place with goods that nobody takes from yet, to the nearest other one that takes them. */
function carries(layout: Layout, kind: Kind, near: Spot, picked: readonly string[], had: Settings, me?: string): Settings {
  const chosen = (p: Placed) => Number(!picked.includes(p.item.id)), taken = (p: Placed) => Number(has(layout, 'from', p.item.id, me));
  const outlets = allFree(layout, 'out'), sources = choices(layout, kind, 'from').filter((p) => p.item.id !== had.to && (!p.ports.length || outlets.some((e) => e.id === p.item.id)));
  const source = had.from ? layout.items.get(String(had.from)) : inOrder(sources, chosen, taken, (p) => far(p.item.at, near)).find((p) => gives(layout, p).length);
  if (!source) return {};
  const line = joined(layout, [source.item.id]), goods = gives(layout, source), inlets = allFree(layout, 'in');
  const goals = choices(layout, kind, 'to').filter((p) => !line.has(p.item.id) && (!p.ports.length || inlets.some((e) => e.id === p.item.id)));
  const to = had.to || inOrder(goals, chosen, (p) => far(p.item.at, source.item.at)).find((p) => goods.some((g) => takesIn(p, g)))?.item.id;
  return { from: source.item.id, ...(to && { to }) };
}

/** Someone new at work: with what they do, and where they stand to begin with, which is null when there is nothing for them. */
export function employed(layout: Layout, robots: Robots, kind: Kind, near: Spot, picked: readonly string[], me?: Item): { set: Settings; at: Spot | null } {
  const had = me?.set ?? {}, stands = (p?: Placed) => (p ? standsBy(layout, robots, p, me?.id) : null);
  if (kind.fields.at?.type === 'item') {
    const machine = had.at ? layout.items.get(String(had.at)) : machineFor(layout, kind, near, picked, me?.id), [work] = machine ? placesAt(machine) : [];
    return machine && work ? { set: { at: machine.item.id, ...tends(layout, kind, machine, work, had) }, at: stands(machine) } : { set: {}, at: null };
  }
  const set = carries(layout, kind, near, picked, had, me?.id);
  return { set, at: stands(layout.items.get(String(set.from))) };
}
