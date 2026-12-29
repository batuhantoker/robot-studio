/** Taking something from an item, and setting something down on one, from the first reach until the hands are free again. */
import type { Vec3 } from '../../../math/linear/vec';
import { into, out, turned } from '../../frames';
import type { Good } from '../../goods';
import type { Pose } from '../../types';
import { someone } from '../walk/others/crowd';
import { type Deed, type Walker, halt } from '../walk/walker';
import { STANDS, floorOf, roomAt } from '../ways/floor';
import { blocksIn, isFree } from './ahead';
import { fits, goesBy, opensBy } from './fit';
import { boxRound, leans, palms } from './lean';
import { CLOSEST, READY, behind, deepOf, gripOf, heldAs } from './load';
import { AHEAD, ARMS, HAND, PULL, handsAt, reach } from './reach';
import { flows } from './rides';
import { getsNowhere, getsSomewhere } from './vain';

/** Seconds the hands take to close on something and to let go of it. */
const GRIPS = 0.3, OPENS = 0.25;
/** So long the hands don't get this much further before they give up (s, m), and before whoever is in their way is asked to go (s). */
const TRIES = 4, FURTHER = 0.01, ASKS = 1.6;
/** So long they wait in all for a gap that comes by on a conveyor, and by then they should have got hold of what rides by (s). */
const GAPS = 10, GETS = 1.5;

const goodOf = (now: Walker, id: string): Good | undefined => now.around.good(id);

/** On to the next step of it, with the hands at rest. */
function goOn(deed: Deed, step: Deed['step']): void {
  [deed.step, deed.time, deed.held, deed.across, deed.up] = [step, 0, 0, 0, 0];
}

/** Whether the hands have come to where they go, and the feet to within `near` metres; `held` counts the time in which they don't get on. */
function gets(now: Walker, deed: Deed, aim: Parameters<typeof reach>[2], near = 0.002): boolean {
  const { met } = now.m;
  now.m.met = '';
  const left = reach(now, deed, aim), { load, hands } = now.m, [x, y, z] = load ? [load.x, load.y, load.z] : hands!, [u, v, w] = deed.last;
  // Whoever was in the way has gone.
  if (Math.hypot(x - deed.off - u, y - v, z - w) > FURTHER || (met && !now.m.met)) [deed.last, deed.held] = [[x - deed.off, y, z], 0];
  else deed.held += now.dt;
  return left < 0.002 && Math.abs(deed.off - aim.off) < near;
}

/** Where the hands are before they reach out to that height, and after: ahead of the body, or right at it where that isn't free all the way. */
function ready(now: Walker, { stand, item, off }: Deed, wide: number, to: number): Vec3 {
  const [x, y, z] = READY, low = Math.min(z, to) - HAND.down;
  return isFree(blocksIn(now, stand, item, [-wide / 2, wide / 2], ''), x - off, low, HAND.deep, Math.max(z, to) - low + HAND.tall) ? [x, y, z] : [CLOSEST, y, z];
}

/** The hands go along with what they reach for while it rides on. */
function goAlong({ m }: Walker, deed: Deed, at: Pose): void {
  const [a, b] = [into(deed.stand, deed.to), into(deed.stand, at)], share = Math.min(1, deed.time / 0.3);
  if (m.hands) m.hands = [m.hands[0] + (b.x - a.x) * share, m.hands[1] + (b.y - a.y) * share, m.hands[2]];
  deed.to = at;
}

/** Let go of the job: with the hands empty they come back, and what is in them is brought back to the body. */
export function giveUp(now: Walker): void {
  const { m } = now, { deed } = m;
  if (!deed) return;
  if (deed.step === 'goes') [m.deed, m.apart] = [null, m.load ? m.apart : 0];
  else goOn(deed, m.load ? 'lifts' : 'leaves');
  halt(m);
}

/** The hands don't get on, so it is given up, and tried elsewhere or later. */
function givesUp(now: Walker, deed: Deed): void {
  getsNowhere(now, deed);
  giveUp(now);
}

/** It has ridden by, or somebody was quicker; but after so long it is because their hands don't get to it. */
const misses = (now: Walker, deed: Deed): void => (deed.time > GETS ? givesUp(now, deed) : giveUp(now));

/** Reaching for something that lies or rides there. */
function takes(now: Walker, deed: Deed): void {
  const { m } = now, good = goodOf(now, deed.good), free = good && now.around.offers(deed.item).includes(good);
  if (!good || !free) return misses(now, deed);
  const on = now.around.where(good), { at, size } = boxRound(good.size, on), to = into(deed.stand, at), { aside, wide } = palms(size, to.yaw, deed.grip);
  // A little further back, where there is room behind them.
  const back = (more: number) => Math.min(behind(to.x - more, deepOf(size, to.yaw)), 0.3), { x, y } = facing(deed, back(PULL)), off = back(roomAt(floorOf(now.around.layout), x, y) < STANDS ? 0 : PULL);
  if (Math.hypot(to.x + off, to.y) > ARMS + 0.01) return misses(now, deed);
  if (!m.hands) [m.hands, m.apart] = [ready(now, deed, wide, to.z + gripOf(size)), wide + opensBy(deed)];
  goAlong(now, deed, on);
  // In a bend the place to stand for it moves on as well.
  const there = gets(now, deed, { at: handsAt(size, { ...to, y: to.y + aside }), off, over: true }, PULL);
  if (deed.step === 'reaches') {
    if (there) goOn(deed, 'grips');
    else if (deed.held > TRIES) givesUp(now, deed);
    return;
  }
  m.apart = wide + opensBy(deed) * Math.max(0, 1 - deed.time / GRIPS);
  if (deed.time < GRIPS || !there) return;
  // It may have ridden on to where there is no way out with it.
  if (!fits(now, deed.item, deed.stand, { at: to, size }, good.id, deed.side) || !now.around.take(good)) return giveUp(now);
  m.load = { ...into(m.at, boxRound(good.size, good.at).at), good: good.id, size: [...size], grip: [...deed.grip], tilt: on.tilt ?? 0, roll: on.roll ?? 0 };
  getsSomewhere(now, deed.item);
  goOn(deed, 'lifts');
}

/** Bringing what they hold to its place on an item. */
function puts(now: Walker, deed: Deed): void {
  const { m } = now, good = goodOf(now, m.load!.good)!, { at, size } = boxRound(good.size, deed.to), to = into(deed.stand, at);
  if (!leans(now)) return;
  const off = Math.min(Math.max(behind(to.x, deepOf(size, to.yaw)), AHEAD - to.x), deed.back), by = goesBy(now, deed, to, false)!;
  if (!gets(now, deed, { ...by, off }) || by.at !== to) {
    if (flows(now, deed.item) ? deed.time > GAPS : deed.held > TRIES) givesUp(now, deed);
    return;
  }
  // Where it is now, to the last digit.
  good.at = into(now.at, deed.to);
  if (!now.around.put(good, deed.item, deed.to)) {
    m.strict = deed.item;
    return giveUp(now);
  }
  [m.load, m.last] = [null, deed.item];
  getsSomewhere(now, deed.item);
  goOn(deed, 'opens');
}

/** The hands come away from there, empty. */
function leaves(now: Walker, deed: Deed): void {
  const { m } = now, [x, y, z] = ready(now, deed, m.apart, m.hands?.[2] ?? 0);
  if (!m.hands || gets(now, deed, { at: { x: x - deed.off, y, z: z - 0.05, yaw: 0 }, off: deed.off }) || deed.held > TRIES) [m.hands, m.apart, m.deed] = [null, 0, null];
}

/** Up with what they hold and in to the body, and back to where they can turn with it. */
function lifts(now: Walker, deed: Deed): void {
  const { m } = now, { good, size, yaw } = m.load!, hold = heldAs(size, yaw, deed.high), by = deed.side ? goesBy(now, deed, into(deed.stand, boxRound(goodOf(now, good)!.size, deed.to).at), true) : null;
  // It isn't theirs to put back, so whoever is in the way is waited for.
  if (!gets(now, deed, by ? { ...by, off: deed.off } : { at: { ...hold, x: hold.x - deed.back }, off: deed.back }) && (deed.held < TRIES || someone(now, m.met)) || by) return;
  [m.high, m.deed] = [deed.high, null];
}

/** Whether the item is still where it was when they began. */
export function isThere({ around: { layout } }: Walker, { item, home }: Deed): boolean {
  const at = layout.items.get(item)?.item.at;
  return !!at && at.x === home.x && at.y === home.y && at.yaw === home.yaw;
}

/** On with what their hands are at, until it is over, whatever comes of it. */
export function goesOn(now: Walker): void {
  const { m, dt } = now, deed = m.deed!;
  deed.time += dt;
  if ((deed.step === 'reaches' || deed.step === 'grips') && !isThere(now, deed)) giveUp(now);
  if (deed.step === 'opens') {
    m.apart += (opensBy(deed) * dt) / OPENS;
    if (deed.time >= OPENS) goOn(deed, 'leaves');
  } else if (deed.step === 'leaves') leaves(now, deed);
  else if (deed.step === 'lifts') lifts(now, deed);
  else if (deed.does === 'put') puts(now, deed);
  else takes(now, deed);
  if (!m.deed) m.sway = 0;
  m.asks = m.deed && deed.held > ASKS ? m.met : '';
}

export const begins = (deed: Deed): void => goOn(deed, 'reaches');
export const facing = (deed: Deed, off: number): { x: number; y: number; yaw: number } => {
  const { x, y, yaw } = out(deed.stand, { x: -off, y: 0, yaw: 0 });
  return { x, y, yaw: turned(yaw) };
};
