/** What every kind of item says about itself: its settings, its shape, where goods cross it, and how it runs. */
import type { Vec3 } from '../math/linear/vec';
import type { GoodId } from './goods';
import type { Behaviour } from './run/behaviour';
import type { Path, Pose, Settings, Spot } from './types';

export type GroupId = 'belts' | 'machines' | 'people' | 'storage' | 'building';

interface Labelled {
  label: string;
  /** Said only where the label doesn't say it. */
  hint?: string;
}

/** Kept in the unit it is shown in, so a turn is in degrees. */
export interface NumberField extends Labelled {
  type: 'number';
  min: number;
  max: number;
  step: number;
  start: number;
  unit: '' | 'm' | 'm/s' | 's' | 'kg' | '°' | '/min';
}

export interface ChoiceField extends Labelled {
  type: 'choice';
  options: readonly (readonly [value: string, label: string])[];
  start: string;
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

/** An item as its kind reads it: every setting there and within its limits. */
export interface Made<S = Settings> {
  readonly set: S;
  readonly path: Path;
}

/** Where goods cross its edge: the middle of their way, on the surface they ride on, `yaw` being where they go. */
export interface Port {
  id: string;
  way: 'in' | 'out';
  at: Pose;
  width: number;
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
  moves?: true;
  /** Only a mark on the floor, a few millimetres high: it can be clicked, and nobody meets it. */
  mark?: true;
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
  /** The corners it comes with, for a kind that is drawn by them. */
  path?: Path;
  /** A site has one at most. */
  single?: true;
  solids(it: Made<S>, m?: M): Solid[];
  ports?(it: Made<S>): Port[];
  /** What can be dragged besides the corners of a path. */
  grips?(it: Made<S>): Grip[];
  /** Where someone stands who works at it, facing it; the best place first. */
  stands?(it: Made<S>): Spot[];
  /** Where goods are set down on it, the best place first; without it anywhere on a `top`. */
  nests?(it: Made<S>): Pose[];
  /** Goods that lie on it when the site starts. */
  stock?(it: Made<S>): { what: GoodId; at: Pose }[];
  /** Without it the item only stands there. */
  runs?: Behaviour<S, M>;
}
