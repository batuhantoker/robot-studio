/** Where the two feet are. A foot on the floor stays exactly where it is until it is its turn, however the body goes on. */
import { into } from '../../../../../core/site/frames';
import type { PersonMemory } from '../../../../../core/site/people/person';
import type { Spot } from '../../../../../core/site/types';
import { type Foot, aim, land, lift } from './foot';
import { LANDS, standing, stepLength } from './gait';
import { type Legs, type Way, beside, from, heads, home, lerp, near, track } from './places';
import { settle } from './settle';

export interface Steps {
  /** Pairs of steps taken, 0 where the left foot lands, and how far the body is still from that after it set off anew. */
  phase: number;
  lag: number;
  /** Pairs of steps a metre, and a second when it turns: whichever makes more of them counts, and that is the pace, in pairs a second. */
  metre: number;
  second: number;
  pace: number;
  /** One step now (m), what the body and the heels make of it as that changes, and the share of a pair for which a foot stands. */
  step: number;
  stride: number;
  stood: number;
  /** From 0 straight on to 1 on the spot, and the most of that since a foot left the floor. */
  sharp: number;
  quick: number;
  /** m/s, and how fast that gets less (m/s²). */
  speed: number;
  slows: number;
  way: Way;
  /** How much of what the body does is walking, from 0 to 1. */
  walk: number;
  going: boolean;
  feet: [Foot, Foot];
}

/** Seconds in which walking fades in and out, and the longest a foot is in the air, walking and turning on the spot. */
const FADE = 0.3, LONGEST = 0.7, SPOT = 0.36;
/** The furthest the body turns in one step (rad): in a sharp turn steps are short and quick. */
const TURN = 0.75;
/** A body that turns faster than this takes the steps of a walk, and goes on with them until it is slower than that (rad/s). */
const TURNS = 0.6, CALM = 0.35;
/** So many seconds before the body stands the foot behind is on its way to the other. */
const CLOSES = 0.3;
/** The longest time the feet go on by at once (s): when the clock runs ten times as fast, a step fits between two pictures. */
const FINE = 0.04;

const part = (x: number) => x - Math.floor(x);
/** The moment of its own a foot is at: the right one is half a pair later. */
const momentOf = (s: Steps, side: number): number => part(s.phase + side / 2);

/** How wide the feet are apart in a walk, from the middle (m): with small steps nearly as wide as one stands. */
const apart = (step: number, { long, aside }: Legs): number => aside + (0.063 * long - aside) * Math.min(step / 0.35, 1);

/** Where a foot will land: a part of a step ahead of where the body is by then, but no further than where it will come to a stand. */
function goal(at: Spot, s: Steps, legs: Legs, side: number, own: number): Spot {
  const { speed, slows } = s, stops = slows > 0.2 ? speed ** 2 / (2 * slows) : Infinity, time = Math.min((LONGEST * (1 - own)) / (1 - s.stood), slows > 0.2 ? speed / slows : Infinity);
  const goes = Math.min(2 * s.step * (1 - own), speed * time - (slows * time ** 2) / 2), then = Math.sqrt(Math.max(speed ** 2 - 2 * slows * goes, 0)), grows = stepLength(then, legs.long) / stepLength(speed, legs.long);
  const ahead = (goes * (1 + grows)) / 2 + LANDS * s.step * grows, ends = s.sharp < 0.5 && ahead > stops + legs.ahead;
  const place = ends ? home(from(at, stops, 0), legs, side) : track(at, s.way, side, ahead, Math.min(1 / s.pace, LONGEST / (1 - s.stood)) * (1 - own), s.stood / s.pace, apart(s.step, legs));
  return beside(place, s.feet[1 - side].from, side, legs);
}

/** How long and how quick steps are now; `soft` is how far it goes over to the time a foot stands then. */
function set(s: Steps, { speed, hands }: PersonMemory, legs: Legs, soft: number): void {
  s.metre = 1 / (2 * stepLength(speed, legs.long) * (hands ? 0.95 : 1));
  s.second = Math.abs(s.way.round) / (2 * TURN);
  s.pace = Math.max(speed * s.metre, s.second, 0.01);
  s.step = speed / (2 * s.pace);
  s.stride += (s.step - s.stride) * soft;
  s.sharp = Math.max(s.second - speed * s.metre, 0) / Math.max(s.second, 0.3);
  s.stood += (standing(speed) - 0.14 * s.sharp - s.stood) * soft;
  // A foot in the air stays as far on its way as it is.
  const side = s.feet.findIndex((f) => f.air !== null);
  s.quick = Math.max(s.sharp, side < 0 ? 0 : s.quick);
  if (side >= 0) s.phase = part(s.stood + (1 - s.stood) * (s.feet[side].air ?? 0) + side / 2);
}

/** Feet where they must be for what the memory says now, with nothing known from before. */
export function stepsOf(m: PersonMemory, legs: Legs): Steps {
  const going = m.speed > 0.01, still = (side: number): Foot => ({ from: home(m.at, legs, side), to: home(m.at, legs, side), air: null, start: 0, moment: 0.2 });
  const s: Steps = { phase: 0, lag: 0, step: 1, stride: 0, metre: 0, second: 0, pace: 0, stood: 0.6, sharp: 0, quick: 0, speed: m.speed, slows: 0, way: { ahead: 0, left: 0, round: 0, calms: 0 }, walk: going ? Math.min(m.since / FADE, 1) : 0, going, feet: [still(0), still(1)] };
  set(s, m, legs, 1);
  if (!going) return s;
  s.phase = part(m.walked / (2 * s.step));
  s.feet.forEach((foot, side) => {
    const own = momentOf(s, side);
    foot.from = from(m.at, s.step * (LANDS - 2 * own), (side ? -1 : 1) * apart(s.step, legs));
    foot.to = goal(m.at, s, legs, side, own);
    foot.air = own < s.stood ? null : (own - s.stood) / (1 - s.stood);
    foot.moment = own;
  });
  return s;
}

/** Off with the foot that is in the air already or has its heel up, the one on the side it turns to, or the one further behind: the other one counts as just landed. */
function setOff(s: Steps, { at }: PersonMemory): void {
  const [a, b] = s.feet, done = (f: Foot): number => (f.air === null ? Math.min(Math.max(f.moment, 0.5), s.stood) : s.stood + (1 - s.stood) * f.air), ahead = into(at, a.from).x - into(at, b.from).x;
  const first = done(a) !== done(b) ? Number(done(b) > done(a)) : Number(Math.abs(s.way.round) > CALM ? s.way.round < 0 : ahead > -0.01), was = s.phase + s.lag;
  s.phase = part(done(s.feet[first]) + first / 2);
  s.lag = s.walk > 0 ? part(was - s.phase + 0.5) - 0.5 : 0;
  s.going = true;
}

/** How much later a foot on the floor is by its place than by its time: so it is when one speeds up, and the steps must hurry. */
function late(s: Steps, at: Spot): number {
  const long = Math.max(s.step, 0.25), all = s.feet.flatMap((foot, side) => (foot.air === null ? [((LANDS / 2 - momentOf(s, side)) * s.step - into(at, foot.from).x / 2) / long] : []));
  return all.length ? Math.min(Math.max(all.reduce((a, b) => a + b) / all.length, -0.1), 0.1) : 0;
}

/** Goes on by `dt` seconds in which the body has walked `moved` metres from `was`. */
export function goOn(s: Steps, m: PersonMemory, legs: Legs, was: Spot, moved: number, dt: number): void {
  const n = Math.ceil(dt / FINE), before = s.speed;
  heads(s.way, was, m.at, dt);
  for (let i = 1; i <= n; i++) go(s, i < n ? { ...m, at: lerp(was, m.at, i / n), speed: before + ((m.speed - before) * i) / n } : m, legs, moved / n, dt / n);
}

function go(s: Steps, m: PersonMemory, legs: Legs, moved: number, dt: number): void {
  const going = m.speed > 0.01 || Math.abs(s.way.round) > (s.going ? CALM : TURNS);
  s.walk = Math.min(Math.max(s.walk + (going ? dt : -dt) / FADE, 0), 1);
  s.slows += ((s.speed - m.speed) / dt - s.slows) * near(dt, 0.04);
  s.speed = m.speed;
  s.lag -= s.lag * near(dt, 0.1);
  if (going) walk(s, m, legs, moved, dt);
  else {
    s.going = false;
    s.stood += (standing(0) - s.stood) * near(dt, 0.1);
    settle(s.feet, s.stood, m.at, s.way, legs, dt);
  }
}

/** How many pairs of steps are made in `dt` seconds. */
function made(s: Steps, at: Spot, moved: number, dt: number): number {
  const by = Math.max(moved * s.metre, s.second * dt), ends = s.slows > 0.2 && s.speed / s.slows < CLOSES, more = (late(s, at) - by) * (1 - s.sharp) ** 2 * near(dt, 0.08);
  // Steps catch up while both feet are down; one in the air goes on at least so fast that it comes down soon.
  if (s.feet.every((f) => f.air === null)) return Math.max(by + more, ends ? 2 * dt : 0);
  return Math.max(by + Math.min(more, 0.2 * by), ((1 - s.stood) * dt) / (ends ? SPOT : LONGEST + (SPOT - LONGEST) * s.quick));
}

function walk(s: Steps, m: PersonMemory, legs: Legs, moved: number, dt: number): void {
  if (!s.going) setOff(s, m);
  set(s, m, legs, near(dt, 0.1));
  s.phase = part(s.phase + made(s, m.at, moved, dt));
  s.feet.forEach((foot, side) => {
    const own = momentOf(s, side);
    // Slower steps stand longer, but a foot that has left the floor doesn't go back to it; one that was flat on it doesn't land again.
    if (foot.air === null && own < s.stood) return void (foot.moment = Math.max(own, foot.moment));
    foot.moment = own;
    if (foot.air !== null && own < 0.4) return land(foot);
    const to = goal(m.at, s, legs, side, own), air = Math.max((own - s.stood) / (1 - s.stood), foot.air ?? 0);
    if (foot.air === null) lift(foot, to, air);
    else aim(foot, to, dt);
    foot.air = air;
  });
}
