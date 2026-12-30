/** Where things are in a carton sealer: along it from its way in, up from its bed (m). */
import { SIDE } from '../../belts/belt';
import { type Good, lengthAlong } from '../../goods';
import { hasFlaps } from '../../loose/all';
import type { Loose } from '../../loose/make';
import { isNarrow } from '../../loose/taken';

export const LONG = 1.78;
/** Rollers up to the gate, where cartons wait until the head is free; then side belts pull them through; then rollers again. */
export const GATE = 0.46;
export const ENDS = [GATE, 1.32, LONG] as const;
/** The flaps are pressed down between these; the tape first touches the carton at `APPLY`, and at `CUT` it is wiped down behind it. */
export const SKI = [0.62, 0.74] as const;
export const APPLY = 0.84;
export const CUT = 1.08;
/** The side belts, from where to where, and what is between them and the masts. */
export const BELTS = { from: 0.54, to: 1.24, thick: 0.09, high: 0.09, low: 0.035 } as const;
/** Another carton of the same size may follow once the one before is this far; when the machine has to set itself anew, once it has left the side belts too. */
export const FREE = CUT + 0.04;
export const PAST = BELTS.to + 0.02;

/** How high the head can go, and how far apart the side belts: enough for what isn't taped to pass. */
export const RAISED = 0.42;
export const WIDEST = 0.52;
/** The masts: along the way, across, and over the bed; their middle. */
export const MAST = { long: 0.09, wide: 0.06, high: 0.78, at: 0.96 } as const;
/** The box under the bed that the lower tape head hangs in: from where to where, and how deep. */
export const BASE = { from: 0.45, to: 1.33, deep: 0.46, least: 0.1 } as const;
/** The roll of tape, its core, the width of the tape, and how far it runs down in front and behind. */
export const TAPE = { r: 0.14, core: 0.038, wide: 0.048, tab: 0.06 } as const;

/** From the middle to the outside of its frame: on a narrow line too it has room for the widest carton between its side belts. */
export const halfOf = (width: number): number => Math.max(width, 0.65) / 2 + SIDE;

/** What the head and the side belts are set to: a height over the bed, and a width. */
export interface Setting {
  head: number;
  apart: number;
}

/** Lower than that the tape that runs down in front would come round below (m). */
const LOW = 0.12;
export const isCarton = ({ id, size }: Pick<Loose, 'id' | 'size'>): boolean => hasFlaps(id) && !isNarrow(size) && size[2] >= LOW;

/** It is made for cartons that lie along the way. */
export const isTaped = ({ what, size }: Pick<Good, 'what' | 'size'>, turn: number): boolean => isCarton({ id: what, size }) && Math.abs(Math.cos(turn)) > 0.7;

/** For anything else the head stays up. */
export const settingFor = (good: Good, turn: number): Setting =>
  ({ head: isTaped(good, turn) ? good.size[2] : RAISED, apart: lengthAlong(good, turn + Math.PI / 2) });
