/**
 * What a truck does: it takes a pallet that is done with to a loading dock, and brings the next one from there. Behind
 * the shut door of the lorry the one is changed for the other; nothing else on the stage comes or goes by itself.
 */
import type { DockMemory } from '../building/dock';
import { into, out } from '../frames';
import { inStore } from '../goods';
import type { Placed } from '../layout';
import { nameOf, say } from '../people/jobs/words';
import { toward } from '../people/walk/walker';
import { BOARDS, type PalletMemory } from '../storage/pallet';
import type { Pose, Spot } from '../types';
import { HOLDS, LIFTS } from './body';
import { type Does, PARKED, type Trucker, carries, does, moved } from './memory';
import { makesWay } from './moves/aside';
import { HOME } from './moves/drive';
import { type Arrival, goes, isIn, isStill } from './moves/go';
import { hereOf } from './moves/here';
import { SOMEBODY, leftOf, mates } from './moves/mates';
import { leadsOn } from './ways/onward';

/** So long a pallet has been done with before it is fetched: whoever has filled it is out of the way by then (s). */
const SURE = 2;
/** So long it waits for the way to be clear before that is a trouble, and leaves a place it can't get to to others (s). */
const PATIENT = 20, LEFT = 8;
/** How fast the forks go up and down (m/s), and how long unloading takes in the lorry, and then loading (s). */
const LIFT = 0.07, UNLOADS = 1.2, LOADS = 1.2;
/** So far from a dock its door is opened, and so far from it another truck may have it; and a truck has to be so much nearer to a place to be left to it (m). */
const OPENS = 4.5, LEAVES = 1, NEARER = 0.5;

const NO_DOCK = say('blocked', 'Finds no loading dock'), TAKEN = say('waits', 'Waits until the loading dock is free');
/** The frame of a pallet's place, in that of the truck that has come for it. */
const DECK = { x: HOLDS, y: 0, yaw: -BOARDS };

const itemsOf = ({ around: { layout } }: Trucker, kind: string): Placed[] => [...layout.items.values()].filter((p) => p.kind.id === kind);
const pallet = ({ around }: Trucker, id: string): PalletMemory | null => (around.layout.items.get(id)?.kind.id === 'pallet' ? (around.memory(id) as PalletMemory) : null);
/** Whether the place it is at work for still waits for its next pallet. */
const isAwaited = (now: Trucker): boolean => pallet(now, now.m.place)?.there === false;

/** Whether another truck that has nothing to do is nearer to a place, and may get there. */
function isOthers(now: Trucker, place: string): boolean {
  const { layout } = now.around, { at } = layout.items.get(place)!.item, far = ({ x, y }: Spot) => Math.hypot(x - at.x, y - at.y);
  return mates(now).some(([id, o]) => o.does === 'rests' && !(o.misses[place]?.until > now.time) && far(out(layout.items.get(id)!.item.at, o.at)) < far(hereOf(now)) - NEARER);
}

/** The place that has waited longest for another pallet, and that no other truck looks after; those it didn't get to come last. */
function due(now: Trucker): string {
  const { misses } = now.m, taken = mates(now).map(([, o]) => o.place), all = itemsOf(now, 'pallet').map(({ item: { id } }) => ({ id, m: pallet(now, id)! }));
  const waits = all.filter(({ id, m }) => !taken.includes(id) && (m.done > SURE || !m.there) && !isOthers(now, id));
  return waits.sort((a, b) => (misses[a.id]?.until ?? 0) - (misses[b.id]?.until ?? 0) || b.m.done - a.m.done)[0]?.id ?? '';
}

const waysFor = ({ m, around: { layout } }: Trucker) => say('works', `Makes way for ${nameOf(layout, m.yields)}`);

/** On to one of some places, from where it can get `on` to one of others, saying `text`, or what keeps it from there. */
function heads(now: Trucker, items: readonly string[], text: string, on?: readonly string[]): Arrival {
  const { m, dt, around: { layout } } = now, got = goes(now, items, now.it.set.pace, on), to = items[0] === HOME ? 'its place' : nameOf(layout, items[0]);
  m.t = got === 'waits' && m.after === SOMEBODY ? m.t + dt : 0;
  if (got === 'none' || m.t > PATIENT || (got === 'waits' && items[0] in m.misses)) m.say = say('blocked', `Can’t get to ${to}`);
  else if (got === 'aside') m.say = waysFor(now);
  else if (got === 'waits') m.say = say('waits', m.after === SOMEBODY ? 'Waits until the way is clear' : `Waits for ${nameOf(layout, m.after)} to pass`);
  else if (m.stuck > 1 && m.met === 'door') m.say = say('waits', 'Waits for the door');
  else if (m.stuck > 1 && m.met) m.say = m.stuck > PATIENT ? say('blocked', `Has ${nameOf(layout, m.met)} in its way`) : say('waits', `Waits for ${nameOf(layout, m.met)} to pass`);
  else if (got !== 'looks') m.say = say('works', text);
  // Something has been put down where it was on its way.
  if (got === 'none' && m.in !== HOME && isIn(now)) moved(now);
  return got;
}

function rests(now: Trucker): void {
  const { m, time } = now, place = due(now), isLost = !!place && !itemsOf(now, 'dock').length, isShut = !!place && place in m.misses && (!!m.way || time < m.misses[place].until);
  if (place && !isLost && !isShut) return does(now, pallet(now, place)!.there ? 'fetches' : 'takes', place);
  const got = heads(now, [HOME], 'Goes back to its place');
  if (isLost) m.say = NO_DOCK;
  else if (isShut) m.say = m.misses[place].say;
  else if (got === 'there') m.say = PARKED;
}

function fetches(now: Trucker): void {
  const { m, around: { layout } } = now, there = pallet(now, m.place);
  // Somebody else has seen to it, or it is gone.
  if (!there?.there || !there.done) return does(now, 'rests', '');
  const docks = itemsOf(now, 'dock').map(({ item }) => item.id), { it, kind } = layout.items.get(m.place)!, got = heads(now, [m.place], kind.stock?.(it).length ? 'Fetches an empty pallet' : 'Fetches a full pallet', docks);
  if (got === 'none' || m.t > PATIENT) {
    if (!leadsOn(layout, m.place, docks).length) m.say = say('blocked', `Finds no way from ${nameOf(layout, m.place)} to a dock`);
    m.misses[m.place] = { until: now.time + LEFT, say: m.say };
    return does(now, 'rests', '');
  }
  if (got !== 'there') return;
  delete m.misses[m.place];
  now.around.tell(m.place, 'goes');
  now.around.shift(m.place, now.id);
  m.load = { look: Number(it.set.look), yaw: into(m.berth!, layout.items.get(m.place)!.item.at).yaw, goods: Object.fromEntries(now.goods().map((g) => [g.id, into(m.at, g.at)])) };
  does(now, 'lifts');
}

/** The forks up or down; true once they are there. */
function lifts({ m, dt }: Trucker, to: number): boolean {
  m.lift = toward(m.lift, to, LIFT * dt);
  return m.lift === to;
}

function takes(now: Trucker): void {
  const { m, around } = now, docks = itemsOf(now, 'dock').map(({ item }) => item.id), held = mates(now).map(([, o]) => o.dock), free = docks.filter((id) => !held.includes(id));
  if (!m.load && !(docks.length && isAwaited(now))) return does(now, 'rests', '');
  if (!free.length) {
    m.asks = '';
    return void (m.say = makesWay(now, now.it.set.pace) ? waysFor(now) : docks.length ? TAKEN : NO_DOCK);
  }
  const own = free.includes(m.dock) ? m.dock : '', got = heads(now, own && m.stuck < PATIENT ? [own] : free, m.load ? 'Takes it to the lorry' : 'Gets the next pallet');
  // The one it can get to is another truck's just now.
  if (got === 'none' && free.length < docks.length) m.say = TAKEN;
  const { way } = m, isShut = mates(now).some(([id, o]) => id === m.asks && o.stays === now.id);
  // It stays its own while it waits or makes way for somebody: it would go from one to the other for ever.
  m.dock = way?.to || (got === 'there' ? m.in : got === 'none' || isShut || m.t > LEFT ? '' : own);
  if (way?.to && leftOf(way) < OPENS) around.tell(way.to, 'open');
  if (got === 'there') does(now, 'changes');
}

/** What the place it does this for comes with, on a new pallet. */
function loads(now: Trucker): void {
  const { m, around: { layout } } = now;
  if (!isAwaited(now)) return;
  const { it, kind } = layout.items.get(m.place)!;
  m.load = { look: Number(it.set.look), yaw: DECK.yaw, goods: {} };
  for (const { what, at, like } of kind.stock?.(it) ?? []) {
    const own: Pose = out(DECK, at), good = inStore(now.make(what, out(m.at, own), like));
    m.load.goods[good.id] = own;
  }
}

/** Behind the shut door it is turned the way it has to lie at the end it is brought to. */
function turnsLoad({ m, around: { layout } }: Trucker): void {
  const { it, kind, item } = layout.items.get(m.place)!, stock = kind.stock?.(it) ?? [], load = m.load!, { berth } = m.way!;
  load.yaw = into(berth, item.at).yaw;
  Object.keys(load.goods).forEach((id, i) => { if (stock[i]) load.goods[id] = into(berth, out(item.at, stock[i].at)); });
}

function changes(now: Trucker): void {
  const { m, around, dt } = now, { up } = around.memory(m.dock) as DockMemory, was = m.t;
  m.say = say('works', m.load ? 'Unloads into the lorry' : 'Loads the next pallet');
  around.tell(m.dock, 'shut');
  if (up > 0) return;
  m.t += dt;
  if (was < UNLOADS && m.t >= UNLOADS) {
    for (const good of now.goods()) now.drop(good);
    m.load = null;
  }
  if (m.t < UNLOADS + LOADS) return;
  loads(now);
  does(now, m.load ? 'brings' : 'rests', m.load ? m.place : '');
}

function brings(now: Trucker): void {
  const { m } = now;
  if (!lifts(now, LIFTS)) return;
  // The place is gone, or has got another one.
  if (!isAwaited(now)) return does(now, 'takes', '');
  const isInLorry = !m.way && !!m.dock && m.in === m.dock, got = heads(now, [m.place], Object.keys(m.load!.goods).length ? 'Brings a full pallet' : 'Brings an empty pallet');
  if (isInLorry && m.way) turnsLoad(now);
  if (got === 'there') does(now, 'lowers');
}

function lowers(now: Trucker): void {
  const { m } = now;
  if (m.in !== m.place || !isAwaited(now)) return does(now, 'brings');
  if (!lifts(now, 0)) return;
  carries(now);
  now.around.shift(now.id, m.place);
  now.around.tell(m.place, 'comes');
  m.load = null;
  does(now, 'rests', '');
}

const WORK: Record<Does, (now: Trucker) => void> = {
  rests, fetches, takes, changes, brings, lowers,
  lifts: (now) => void (lifts(now, LIFTS) && does(now, 'takes')),
};

/** The door is held open until it is out; then the next truck may come. */
function leaves({ m, around }: Trucker): void {
  const { way } = m, isOut = way ? way.from?.of !== m.dock || way.leg > 0 || way.s > way.comes + LEAVES : m.berth?.of !== m.dock;
  around.tell(m.dock, isOut ? 'shut' : 'open');
  if (isOut) m.dock = '';
}

export function works(now: Trucker): void {
  const { m } = now;
  if (m.berth && !isStill(now, m.berth)) {
    // From a lorry that is gone no way leads back in.
    if (m.berth.of === m.dock) moved(now);
    else [m.in, m.berth] = ['', null];
  }
  WORK[m.does](now);
  if (m.dock && m.does !== 'takes' && m.does !== 'changes') leaves(now);
  carries(now);
}
