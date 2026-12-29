/** What somebody who walks remembers, besides what everyone can see of them. */
import type { Vec3 } from '../../../math/linear/vec';
import { out, turned } from '../../frames';
import type { Now } from '../../run/behaviour';
import type { Pose, Settings, Spot } from '../../types';
import { type PersonMemory, standing } from '../person';
import type { Point } from '../ways/floor';

/** A place to go to on the stage; `yaw` is null where it doesn't matter which way they face. */
export interface Goal {
  x: number;
  y: number;
  yaw: number | null;
  /** What it costs besides the way there (m). */
  more?: number;
  /** For how many metres they come straight in, facing as they will stand. */
  straight?: number;
}

/** The line they are on, on the stage. */
export interface Walk {
  line: Point[];
  goal: Goal;
  /** Metres along it, and to its left. */
  s: number;
  aside: number;
  /** A few steps back or to the side: they don't turn the way they go. */
  steps: boolean;
}

/** What they have in their hands: the box round it, by the middle of its underside in their own frame, and how it leans in there. */
export interface Load extends Pose {
  good: string;
  size: Vec3;
  /** How far in from its left and its right end the palms are (m). */
  grip: [left: number, right: number];
}

/** Something that is taken from an item, or set down on one. */
export interface Deed {
  does: 'take' | 'put';
  item: string;
  /** Which good; '' while they wait for one to come by. */
  good: string;
  /** Where the item is, where the good lies on it or is to lie, and where they stand for it, facing it, on the stage. */
  home: Spot;
  to: Pose;
  stand: Spot;
  /** What is held by one end there goes in and out along its length: so far to the left of its place it is first (m); and where the palms are on it, as in a load. */
  side: number;
  grip: [left: number, right: number];
  /** How far behind that they turn with it in their hands, how much higher than usual they hold it there, and how far behind they are now (m). */
  back: number;
  high: number;
  off: number;
  step: 'goes' | 'reaches' | 'grips' | 'lifts' | 'opens' | 'leaves';
  /** Seconds they have been at this step, for how many of them the hands haven't got on, and where these were when they last did, seen from the stand. */
  time: number;
  held: number;
  last: Vec3;
  /** How fast the hands go across, up, and round (m/s, rad/s). */
  across: number;
  up: number;
}

/** Where on the stage they have been trying to get on from, however often they have set off: since when, since when with nobody in their way, and until when (s). */
export interface Try {
  x: number;
  y: number;
  since: number;
  free: number;
  last: number;
}

export interface WalkerMemory extends PersonMemory {
  walk: Walk | null;
  load: Load | null;
  /** How much higher than usual they hold it (m), and for how many seconds yet at least. */
  high: number;
  raised: number;
  deed: Deed | null;
  /** The item they have last set something down on; '' once that is dealt with. */
  last: string;
  /** The item that has refused something turned half round: there they set things down just as its places say. */
  strict: string;
  /** Where they wait until there is something to do. */
  spot: Spot | null;
  /** Where their item stands: when it is moved, they and all they know of the stage are elsewhere. */
  home: Spot | null;
  /** Seconds they stand still yet, after they have been put somewhere else. */
  rest: number;
  /** How fast they go to their left (m/s) and turn (rad/s). */
  sway: number;
  spin: number;
  /** What they have chosen to do about the others: metres to the left of their line, and a part of their pace. */
  side: number;
  haste: number;
  /** Seconds until they look round again, and until when they don't look for a way again where there was none. */
  look: number;
  lost: number;
  /** What came of their last look for something to do. */
  found: '' | 'none' | 'lost' | 'tight' | 'far' | 'robot' | 'truck';
  /** Where they will be, as x and y every `BEAT` seconds from `then` on: the others count on it. */
  ahead: number[];
  then: number;
  /** Where on their line they stop for something. */
  stop: number | null;
  /** The narrow stretch of their line they are in or about to enter, from and to. */
  claim: [number, number] | null;
  /** Who stands in their way, for how many seconds they haven't got on, and who they ask to make way. */
  met: string;
  stuck: number;
  tries: Try | null;
  asks: string;
  /** The item with a door that stays shut, and until when they go round it. */
  shut: string;
  round: number;
  /** They only walk by: robots they keep away from, and out of their cells. */
  strolls: boolean;
  /** Who they make way for, until when at most, where they stood, and whether the other has come by there; and until when they needn't look whether there is a place to go. */
  yields: string;
  until: number;
  from: [number, number];
  passed: boolean;
  penned: number;
}

/** Seconds between two of the places they announce. */
export const BEAT = 0.25;

export type Walker<M extends WalkerMemory = WalkerMemory> = Now<Settings, M>;

export const walker = (): WalkerMemory => ({
  ...standing(), walk: null, load: null, high: 0, raised: 0, deed: null, last: '', strict: '', spot: null, home: null, rest: 0, sway: 0, spin: 0, side: 0, haste: 1, look: 0, lost: 0, found: '', ahead: [], then: 0,
  stop: null, claim: null, met: '', stuck: 0, tries: null, asks: '', shut: '', round: 0, strolls: false, yields: '', until: 0, from: [0, 0], passed: false, penned: 0,
});

/** Where they stand on the stage. */
export const spotOf = ({ at, m }: Pick<Walker, 'at' | 'm'>): Spot => out(at, m.at);

/** What they do now; the seconds they have been at it begin anew when it changes. */
export function does(m: PersonMemory, what: PersonMemory['does'], dt: number): void {
  if (m.does === what) m.since += dt;
  else [m.does, m.since] = [what, 0];
}

/** What rounds to a clean number, so that no memory holds a -0. */
export const clean = (v: number): number => v || 0;

/** They stop where they are. */
export function halt(m: WalkerMemory): void {
  [m.walk, m.claim, m.stop, m.ahead] = [null, null, null, []];
  [m.speed, m.sway, m.side, m.haste, m.stuck] = [0, 0, 0, 1, 0];
  [m.met, m.asks] = ['', ''];
}

/** Toward a value by at most so much. */
export const toward = (now: number, to: number, by: number): number => now + Math.min(Math.max(to - now, -by), by);

/** How far it is round to a direction. */
export const roundTo = (from: number, to: number): number => turned(to - from);
