/** What is asked of a build, and what the checks answer: figures for a panel and findings in words. */
import type { ArmPart, BasePart } from '../parts/types';
import type { Place } from '../recipe';

export interface Loadout {
  base: BasePart;
  arm: ArmPart;
  at: Place;
  /** The tool (kg), and how far its working end is past the flange (m); zeros for a bare flange or an arm's own gripper. */
  tool: { kg: number; length: number };
  /** What it should lift (kg). */
  load: number;
  /** What the user calls them, for the sentences: "Husky", "UR5e". */
  names: { base: string; arm: string };
  work?: Work;
}

/** What it is for, as far as that asks for something of its parts. */
export interface Work {
  /** "sanding" */
  doing: string;
  /** The least and the most it presses with (kg); null when it lifts its load. */
  push: [least: number, most: number] | null;
  /** The tool this takes and what is there instead: "an orbital sander", "no tool". Null when the tool will do. */
  tool: { takes: string; has: string } | null;
  /** It goes down to the floor; all other work is on a table. */
  low: boolean;
}

export interface Finding {
  /** 'stop': it can't do that. 'care': it can, within a limit worth knowing. */
  level: 'stop' | 'care';
  /** The part to change. */
  part: 'base' | 'arm' | 'tool';
  text: string;
  /** The same in a few words, for a row in a list. */
  short: string;
}

/** A figure and its limit, worked out far enough to draw as a small bar. */
export interface Gauge {
  /** Null where a number it needs isn't known. */
  value: number | null;
  limit: number | null;
  /** How much of the bar to fill, 0 to 1; null for no bar. */
  fill: number | null;
  /** The bar's colour. */
  level: 'ok' | Finding['level'];
}

export type Side = 'ahead' | 'behind' | 'left' | 'right';

/** The arm stretched out level the worst way round: how far that moves the balance point, of the room it has to the edge of the stance (m). */
export interface Tip extends Gauge {
  /** Left between the balance point and the edge (m); below zero it tips over. */
  margin: number | null;
  /** The way it would go over. */
  side: Side | null;
  /** The margin in a hard stop or turn (m). None on legs, which step to catch it. */
  jolted: number | null;
}

export interface Figures {
  /** Arm, control box, tool and load on the base (kg). */
  deck: Gauge;
  /** Tool and load at the arm's wrist (kg). */
  wrist: Gauge;
  tip: Tip;
  /** With the tool pointing straight down, how far past the robot's own edge it touches the floor, and a table 0.75 m high (m); null on a side where it can't. */
  floor: Record<Side, number | null>;
  table: Record<Side, number | null>;
  /** The highest the tool gets above the floor, pointing up where it can (m). */
  top: number;
  /** The whole robot without its load (kg); null when a weight isn't known. */
  weight: number | null;
}

/** What a search on the robot itself found: its base stands in the arm's way, which the figures from the tables don't know. */
export interface Measured extends Pick<Figures, 'floor' | 'table'> {
  /** The sides where nothing but the base keeps the tool from the floor. */
  blocked: Side[];
}

/** One check's figure, and what is wrong if anything is. */
export interface Checked<T> {
  figure: T;
  finding: Finding | null;
}
