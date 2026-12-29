/** How an item runs: a small machine that is moved on step by step, and what it can see and do on its site. */
import type { Good, GoodId, Like } from '../goods';
import type { Made, Solid } from '../kind';
import type { Layout } from '../layout';
import type { Stroke } from '../surface/coat';
import type { Does } from '../surface/finishes';
import type { Pose, Settings, Spot } from '../types';

/** `waits` for something to come, `blocked` when what it has can't go on. */
export type State = 'works' | 'waits' | 'blocked' | 'off';

export interface Say {
  state: State;
  /** As the user reads it: "Milling, 12 s left". */
  text: string;
  /** It will never go on unless something is changed on the stage. */
  wrong?: true;
  /** It waits for somewhere to put things. */
  room?: true;
  /** Something is in its way, which may only be passing. */
  passing?: true;
  /** From another place it may get there. */
  elsewhere?: true;
  /** What it waits for is on its way. */
  coming?: true;
}

export interface Order {
  id: string;
  /** On a button: "Start". */
  label: string;
}

/**
 * `M`, what it remembers, is plain data that is changed in place: it is copied, compared and sent about. Goods and items
 * are in it by their id, and any of them may be gone by the next step.
 */
export interface Behaviour<S = Settings, M = unknown> {
  start(it: Made<S>): M;
  /** Move on by `now.dt` seconds. What it leads into has moved already, what leads into it moves later, people last; else they go by id. */
  step(now: Now<S, M>): void;
  says(m: M, it: Made<S>): Say;
  /** How far the front of `good`, which wants to come in, may go past a port now (m); for a kind with a port that leads in. Anyone may ask at any time: decide in `step`, only answer here. */
  room?(now: Now<S, M>, port: string, good: Good): number;
  /** `good` has come in through a port and is this item's now, its middle `over` metres past it. */
  enter?(now: Now<S, M>, good: Good, port: string, over: number): void;
  /** Where `good` would come to lie if it were set down at `at`, or null where it can't; only a question, nothing changes. Without it, goods lie on a `top` as they are put. */
  lay?(now: Now<S, M>, good: Good, at: Pose): Pose | null;
  /** `good` has been set down and is this item's now, at `good.at`. */
  laid?(now: Now<S, M>, good: Good): void;
  /** Whether a good can be taken away now, which it can without this. */
  frees?(now: Now<S, M>, good: Good): boolean;
  /** A tool goes over what it holds, for the step that is being made; false when that does nothing to it. */
  stroke?(now: Now<S, M>, stroke: Stroke): boolean;
  /** What it can be told to do as it is now. */
  orders?(m: M, it: Made<S>): Order[];
  told?(now: Now<S, M>, order: string): void;
  /** It moves about, and somebody has put it elsewhere: it is there now, wherever it had gone. Without it, it stays as far from its spot as it was. */
  moved?(now: Now<S, M>): void;
  /** Its settings have changed: go on from where it was, and drop the goods that have no place any more. Without it, it starts over and its goods are gone; what has no behaviour and no stock keeps those that still lie on a top. */
  adapt?(now: Now<S, M>): void;
}

/** Someone on the floor: a robot, or an item of the group `people`, which is where its first solid that `moves` is; one that isn't round is there as several, each a `part`. */
export interface Body {
  id: string;
  part?: number;
  x: number;
  y: number;
  /** Of the circle it takes up. */
  r: number;
  /** What a robot stands on. */
  solids?: readonly Solid[];
  asks?: Asks;
  /** The way it shows it is on, on the stage. */
  line?: Asks['line'];
}

/** Who is to make way for one that can't speak, and where on the stage it would go on. */
export interface Asks {
  who: string;
  line: readonly (readonly [number, number])[];
}

export interface Now<S = Settings, M = unknown> {
  readonly id: string;
  readonly it: Made<S>;
  readonly m: M;
  /** Where it stands on the stage: `out(now.at, p)` brings a pose of its own there, `into` one from there. */
  readonly at: Spot;
  /** Seconds this step covers, `MOST` at most, and seconds since the start. */
  readonly dt: number;
  readonly time: number;
  /** From 0 to 1, by the site's own sequence, so that a run can be repeated. */
  chance(): number;
  /** The goods it carries; one that was taken away isn't among them any more. */
  goods(): Good[];
  /** How far the front of one of its goods may go past a port that leads out (m): 0 where nothing joins it, below 0 where a good hangs back over the joint. */
  ahead(port: string, good: Good): number;
  /** How far the front of the next good is past a port that leads in (m): below 0 while it is on its way, -Infinity when none is. */
  coming(port: string): number;
  /** Hand a good on through a port that leads out, its middle `over` metres past it. */
  pass(good: Good, port: string, over: number): void;
  make(what: GoodId, at: Pose, like?: Like): Good;
  /** The good leaves the site. */
  drop(good: Good): void;
  readonly around: Around;
}

/** The rest of the site, for those who walk about in it or watch it. Spots and poses are on the stage. */
export interface Around {
  readonly layout: Layout;
  /** An item's solids as they stand now, on the stage: doors as far open as they are. */
  solids(item: string): readonly Solid[];
  /** Everyone else on the floor. */
  bodies(): Body[];
  /** Every good there is, also those that can't be taken, and where one of them is. */
  allGoods(): Good[];
  where(good: Good): Pose;
  /** One of them by its id, for as long as there is one. */
  good(id: string): Good | undefined;
  /** What an item carries, or a robot by its key, also what can't be taken; what lies on the bare floor for ''. */
  on(who: string): readonly Good[];
  says(item: string): Say | null;
  /** What an item remembers, for those who know its kind. */
  memory(item: string): unknown;
  /** The goods on an item that can be taken from it now. */
  offers(item: string): Good[];
  /** Take a good from the item that carries it; false when it can't be. It is this one's from then on, `at` in its own frame. */
  take(good: Good): boolean;
  /** Where a good would come to lie on another item if it were set down there now, the best place first. */
  places(good: Good, item: string): Pose[];
  /** Set a good it carries down on another item, at one of its `places`; false when it can't lie there any more. */
  put(good: Good, item: string, at: Pose): boolean;
  /** All that lies on an item goes on to another at once, just as it lies: with the pallet under it. */
  shift(from: string, to: string): void;
  tell(item: string, order: string): void;
  /** The robots that go all over what an item holds. */
  crew(item: string): readonly Mate[];
  /** A part that is worked on all over has come there, or is done with. */
  comes(item: string): void;
  goes(item: string): void;
}

/** One of those that work on the same part: what it does to it, whether it gets to any of it, and the number of the last one it has done all it can to. */
export interface Mate {
  does: Does | 'weld' | 'fit';
  gets: boolean;
  through: number;
  /** It is back where it waits, out of the way of what goes on from there. */
  clear: boolean;
}

/** The longest step (s): anything longer is split, so that nothing jumps past what it should meet. */
export const MOST = 1 / 30;
