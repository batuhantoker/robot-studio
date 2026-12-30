/** What every kind of item says about itself: its settings, its shape, where goods cross it, and how it runs. */
import type { Vec3 } from '../math/linear/vec';
import type { Good, GoodId, Like } from './goods';
import type { Loose } from './loose/make';
import type { LooseId } from './loose/ready';
import type { Asks, Behaviour } from './run/behaviour';
import type { Patch } from './surface/patch';
import type { Path, Pose, Settings, Spot } from './types';

export type GroupId = 'belts' | 'machines' | 'people' | 'storage' | 'building';

/** While a choice of the item is one of these, or while this is true of what it is set to. */
export type When = readonly [field: string, ...values: string[]] | ((set: Settings) => boolean);

interface Labelled {
  label: string;
  /** Said only where the label doesn't say it. */
  hint?: string;
  /** Only shown then. */
  when?: When;
}

/** Kept in the unit it is shown in, so a turn is in degrees. */
export interface NumberField extends Labelled {
  type: 'number';
  min: number;
  max: number;
  /** A field with whole steps stays on them: so many levels are never two and a half. */
  step: number;
  start: number;
  unit: '' | 'm' | 'm/s' | 's' | 'kg' | '°' | '%' | '/min';
}

export interface Choices {
  options: readonly (readonly [value: string, label: string])[];
  start: string;
}

export interface ChoiceField extends Labelled, Choices {
  type: 'choice';
  /** The same where it hangs on what else is set. */
  of?(set: Readonly<Record<string, unknown>>): Choices;
  /** For a choice of goods: what one of a stage's own is called there; null where it can't be chosen. */
  goods?(its: Loose): string | null;
}

export interface SwitchField extends Labelled {
  type: 'switch';
  start: boolean;
}

/** Names another item of the site by its id; '' for none. */
export interface ItemField extends Labelled {
  type: 'item';
  start: '';
  takes(kind: Kind): boolean;
}

export type Field = NumberField | ChoiceField | SwitchField | ItemField;

/** An item as its kind reads it: every setting there and within its limits. It is the same object until the site is changed, so what is worked out from it can be kept by it. */
export interface Made<S = Settings> {
  readonly set: S;
  /** At least two corners, none on the one before, for one that is drawn by them; else none. */
  readonly path: Path;
  /** For a `wall`: what others open in it, in its own frame. */
  readonly gaps: readonly Solid[];
}

/** Where goods cross its edge: the middle of their way, on the surface they ride on, `yaw` being where they go. */
export interface Port {
  /** `in` and `out` where one way leads through. */
  id: string;
  way: 'in' | 'out';
  at: Pose;
  width: number;
  /** Only units on their skids cross it, and they cross no other. */
  line?: true;
}

/**
 * An upright box or drum that stands for a part of the item when others meet it. While the item runs, its solids stay
 * the same ones in the same order; only `at` may change, and only of those that `moves`.
 */
export interface Solid {
  /** What a contact calls it. */
  part: string;
  shape: 'box' | 'drum';
  /** The middle of its underside. */
  at: Pose;
  /** Along its own x and y, and its height; a drum has its diameter in the first two. */
  size: Vec3;
  /** Goods can lie on it. */
  top?: true;
  /** It gets out of the way by itself, as doors do: who looks for a way doesn't count it, but waits for it. */
  moves?: true;
  /** Only a mark on the floor, a few millimetres high: it can be clicked, and nobody meets it. */
  mark?: true;
  /** Part of a wall that is cut away for who looks in from outside, which is the way its x goes: a click from there goes through it. */
  oneWay?: true;
  /** It belongs to what is outside: the picture isn't made larger for it. */
  beyond?: true;
}

export interface Round {
  x: number;
  y: number;
  r: number;
  asks?: Asks;
  line?: Asks['line'];
}

/** A good that lies on an item from the start. */
export interface Stock {
  what: GoodId;
  at: Pose;
  done?: readonly string[];
  like?: Like;
}

/** An end the user can drag to make an item longer or wider: the end `across` stays where it is. */
export interface Grip {
  /** The number field it changes, by `per` for each metre it is dragged the way `at` looks. */
  field: string;
  per: number;
  at: Spot;
  /** Its opposite, by its place in the list. */
  across: number;
}

/**
 * Every frame here is the item's own: its spot on the floor is the origin, +x is its front or the way goods go through it.
 * `S` are its settings and `M` is what it remembers while it runs; the table of kinds holds them all, so both default to any.
 */
export interface Kind<S extends Settings = any, M = any> {
  id: string;
  group: GroupId;
  label: string;
  /** What it is for, in a few words. */
  hint: string;
  /** In the order they are shown. A number called `look` is which of its looks it has: a new item takes one that isn't there yet. Conveyors call theirs `width`, `height` (of the surface goods ride on) and `speed`, so that one can be matched to the next. */
  fields: { readonly [K in keyof S]: Field };
  /** The corners it comes with, for a kind that is drawn by them: always, or only `drawn`. */
  path?: Path;
  drawn?: When;
  /** What a new one is set to, where one that doesn't say is read as something else. */
  fresh?: Partial<S>;
  /** What one may be called after as it is set: a name like that goes on to be true when its settings change. */
  names?(set: S): string;
  /** A site has one at most. */
  single?: true;
  /** A wall or a fence: it leaves out of its solids, and of how it is drawn, what is in `it.gaps`. */
  wall?: true;
  /** What it opens in a `wall` it stands in: a doorway, the way of a belt and the goods on it. */
  opens?(it: Made<S>): Solid[];
  /** As it stands now, or without `m` before it has run. */
  solids(it: Made<S>, m?: M): Solid[];
  ports?(it: Made<S>): Port[];
  /** What can be dragged besides the corners of a path. */
  grips?(it: Made<S>): Grip[];
  /** Where someone stands who works at it, facing it, 0.25 m clear of its solids; the best place first. A hand reaches about a metre from there. */
  stands?(it: Made<S>): Spot[];
  /** Where a good like this one is set down on it, the best place first, with what lies there now; without it anywhere on a `top`. */
  nests?(it: Made<S>, good: Good, on?: readonly Good[]): Pose[];
  /** What is laid on it has left the stage for good, where a truck takes it away. */
  takesOut?(it: Made<S>): boolean;
  /** The circles it takes up on the floor, for one that moves about and isn't round. */
  rounds?(it: Made<S>, m: M): Round[];
  /** What it can work on, for a machine that can't work on everything; the usual one first. */
  takes?: readonly LooseId[];
  /** Which of a stage's own goods it takes then; without it those that are like one of these and as large. */
  carries?(its: Loose): boolean;
  /** What robots go all over with a tool, for a thing that holds a part for that; what it remembers is a `Work` then. */
  surface?(it: Made<S>): Patch;
  /** Where units stop on it for robots to work on them, each as far along its x as the middle of a unit is then; what it remembers are `Rides`. */
  stops?(it: Made<S>): readonly number[];
  /** How that can be set otherwise where robots don't get to all of a unit, the smallest change first. */
  eases?(it: Made<S>): readonly Settings[];
  /** Which steps of what is built a unit has behind it once it is through, without any robots. */
  does?(it: Made<S>): readonly string[];
  /** Panels that it holds out by turns for robots that put them on units, each as it hangs there then; it goes on when it is told 'next'. */
  brings?(it: Made<S>): readonly { what: GoodId; at: Pose }[];
  /** Where glue comes out of it, straight ahead, for robots that lead panes of glass past it. */
  glues?(it: Made<S>): Vec3;
  /** Which ports parcels leave it by, each with the letter of those that do. */
  sorts?(it: Made<S>): readonly (readonly [port: string, letter: string])[];
  /** What else is set so that it is as full as before once one of the stage's own goods lies there. */
  fills?(set: S): Settings;
  /** Goods that lie on it when the site starts, a unit with all that has been done to it; `stands` is where the item does. Each is `laid`, after `start`. */
  stock?(it: Made<S>, stands?: Spot): Stock[];
  /** The same where it isn't all there when the site starts. */
  first?(it: Made<S>): Stock[];
  /** Without it the item only stands there. */
  runs?: Behaviour<S, M>;
}
