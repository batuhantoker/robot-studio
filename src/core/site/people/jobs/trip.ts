/** A trip: to something to take it, or with it to where it belongs. */
import { into } from '../../frames';
import type { Good } from '../../goods';
import type { Say } from '../../run/behaviour';
import type { Pose, Spot } from '../../types';
import { begins, facing, giveUp, isThere } from '../hands/deed';
import { flows } from '../hands/rides';
import { getsNowhere } from '../hands/vain';
import { go } from '../walk/go';
import { without } from '../walk/others/crowd';
import { type Deed, type Goal, type Walker, does, halt, spotOf } from '../walk/walker';
import { type Aim, getsHold, isBusy, isInReach, toPut, toTake } from './aims';
import { GETS, isFar, isTaken, openTo, standsOf } from './stands';
import { say } from './words';

/** `none`: there is nothing to take, or no room to set it down; `lost`: no way there; `far`: out of reach from where one stands; `robot` and `truck`: one is in the way there; `tight`: too little room to stand or turn at it. */
export type Trip = 'busy' | 'waits' | 'none' | 'lost' | 'far' | 'robot' | 'truck' | 'tight';
type Why = Exclude<Trip, 'busy' | 'waits' | 'lost'>;

/** Seconds between two looks for something to do. */
const LOOKS = 0.4;
/** So long they wait at one place of a conveyor before they look for another one (s). */
const COMES_BY = 5;
/** From so far to the side on they reach for what comes by, and from further for what comes fast, so that it is only this far past them once they have it (m). */
const COMES = 0.6, PAST = 0.2;
/** So near to the middle something is right in front of them (m). */
const MIDDLE = 0.05;
/** For how far they come straight in with something in their hands (m). */
const STRAIGHT = 0.6;

const goalOf = ({ deed, more }: Aim, held: boolean): Goal => ({ ...facing(deed, held ? deed.back : 0), more, ...(held && { straight: STRAIGHT }) });
const near = (a: Spot, b: Spot): boolean => Math.hypot(a.x - b.x, a.y - b.y) < 0.01;

/** Off to the nearest of what there is to do. They look again after a while, and until then it is as it was. */
function sets(now: Walker, look: () => readonly Aim[] | Why, pace: number): Trip {
  const { m } = now;
  m.look -= now.dt;
  if (!m.walk && m.look > 0) return m.found || 'waits';
  const aims = look(), got = typeof aims === 'string' ? aims : goesTo(now, aims, pace);
  m.look = LOOKS;
  m.found = got === 'busy' ? '' : got;
  return got;
}

function goesTo(now: Walker, aims: readonly Aim[], pace: number): 'busy' | 'lost' {
  const { m } = now, held = m.load !== null, goals = aims.map((a) => goalOf(a, held)), got = go(now, goals, pace);
  if (got === 'none') return 'lost';
  const i = m.walk ? goals.findIndex((g) => near(g as Spot, m.walk!.goal as Spot)) : got === 'there' ? goals.findIndex((g) => near(g as Spot, spotOf(now))) : -1;
  if (i >= 0) m.deed = aims[i].deed;
  return 'busy';
}

/** What there is to do somewhere, or why there is nothing. */
function orWhy(now: Walker, item: string, look: () => readonly Aim[], places: () => readonly Pose[]): readonly Aim[] | Why {
  const aims = look();
  if (aims.length || isBusy(now, item)) return aims.length ? aims : 'none';
  if (without(now, 'robots', look).length) return without(now, 'trucks', look).length ? 'truck' : 'robot';
  const placed = now.around.layout.items.get(item)!, open = openTo(now, placed);
  // What there is on a conveyor is where it is in among robots, and moves on.
  if (open.length < standsOf(placed).length) return 'none';
  return isFar(now, open, places()) ? 'far' : 'tight';
}

/** Whether a robot has come to stand where they are going. */
const isLost = (now: Walker, deed: Deed): boolean => deed.step === 'goes' && (isTaken(now, deed.stand, 'robot') || (!!now.m.load && isTaken(now, facing(deed, deed.back), 'robot')));

/** On the way to it. */
function comes(now: Walker, deed: Deed, pace: number): Trip | 'there' {
  const { m } = now, back = m.load ? deed.back : 0, got = go(now, [goalOf({ deed, more: 0 }, m.load !== null)], pace);
  if (got === 'none') m.deed = null;
  deed.off = back;
  return got === 'there' ? 'there' : got === 'none' ? 'lost' : 'busy';
}

/** Which of the goods that go by they can take. `held` tells that one has gone by right in front of them that they can't get hold of. */
function next(now: Walker, deed: Deed, goods: readonly Good[]): Good | undefined {
  const { stand, item } = deed, off = (g: Good) => Math.abs(into(stand, now.around.where(g)).y), from = Math.max(COMES, GETS * Number(now.around.layout.items.get(item)!.it.set.speed) - PAST);
  const by = goods.filter((g) => off(g) < from).sort((a, b) => off(a) - off(b)), good = by.find((g) => getsHold(now, item, stand, g));
  if (!good && by.length && off(by[0]) < MIDDLE) deed.held += now.dt;
  return good;
}

/** Take one of these goods from an item: from the first reach on the hands go on by themselves. */
export function fetch(now: Walker, item: string, goods: readonly Good[], pace: number): Trip {
  const { m } = now;
  if (m.deed && (m.deed.item !== item || !isThere(now, m.deed) || isLost(now, m.deed) || (m.deed.good && !goods.some((g) => g.id === m.deed!.good)))) giveUp(now);
  if (!m.deed) {
    if (!goods.length) {
      // As soon as something comes they see it.
      m.look = 0;
      return 'none';
    }
    return sets(now, () => orWhy(now, item, () => toTake(now, item, goods), () => goods.map((g) => now.around.where(g))), pace);
  }
  const got = comes(now, m.deed, pace);
  if (got !== 'there') return got;
  const { deed } = m;
  if (!deed.good) {
    const good = next(now, deed, goods);
    does(m, 'stands', now.dt);
    deed.time += now.dt;
    // Once the conveyor stands nothing comes by any more; and there may be a better place by now.
    if (!good && (deed.time > COMES_BY || !flows(now, item))) {
      if (deed.held) getsNowhere(now, deed);
      m.deed = null;
    }
    if (!good) return goods.length ? 'waits' : 'none';
    [deed.good, deed.to] = [good.id, now.around.where(good)];
  }
  begins(deed);
  return 'busy';
}

/** Bring what they hold to an item and set it down there. */
export function bring(now: Walker, item: string, pace: number): Trip {
  const { m } = now, load = m.load!, good = now.goods().find((g) => g.id === load?.good);
  if (!good) return 'none';
  if (m.deed && (m.deed.item !== item || !isThere(now, m.deed) || isLost(now, m.deed))) giveUp(now);
  if (!m.deed) {
    const places = () => now.around.places(good, item);
    return sets(now, () => (places().length ? orWhy(now, item, () => toPut(now, item, good, load.yaw), places) : 'none'), pace);
  }
  const { deed } = m, got = comes(now, deed, pace);
  if (got !== 'there') return got;
  // Somebody else may have been quicker, and on a conveyor the gaps move on.
  const { y } = into(deed.stand, deed.to), free = now.around.places(good, item).filter((p) => Math.abs(p.z - deed.to.z) < 0.01 && Math.abs(into(deed.stand, p).x - into(deed.stand, deed.to).x) < 0.01);
  const [place] = free.filter((p) => Math.abs(into(deed.stand, p).y - y) < 0.4 && isInReach(now, deed.item, deed.stand, good, p, deed.side)).sort((a, b) => Math.hypot(a.x - deed.to.x, a.y - deed.to.y) - Math.hypot(b.x - deed.to.x, b.y - deed.to.y));
  if (!place) {
    halt(m);
    does(m, 'stands', now.dt);
    deed.time += now.dt;
    // The next gap comes by where they are.
    if (deed.time > COMES_BY || !flows(now, item)) m.deed = null;
    return 'none';
  }
  deed.to = { ...deed.to, x: place.x, y: place.y };
  begins(deed);
  return 'busy';
}

/** There is nothing they can do: they stand where they are, with what they have in their hands. */
export function stops(now: Walker, text: string): Say {
  halt(now.m);
  [now.m.deed, now.m.spot] = [null, null];
  does(now.m, 'stands', now.dt);
  return say('blocked', text);
}
