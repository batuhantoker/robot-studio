/** A person as those who send them about and those who draw them both know them. */
import type { Vec3 } from '../../math/linear/vec';
import type { Solid } from '../kind';
import type { Spot } from '../types';

/** `works` has the hands at something, a panel or a part on a bench. */
export type Doing = 'stands' | 'walks' | 'works';

export interface PersonMemory {
  /** Where they are and which way they face, in the item's own frame: they start where the item stands. */
  at: Spot;
  /** Metres walked since the start: the steps follow it, so that no foot slides. */
  walked: number;
  /** m/s now. */
  speed: number;
  does: Doing;
  /** Seconds they have been at it. */
  since: number;
  /** Between the hands, in their own frame (x ahead, z up from the floor); null with the arms down. */
  hands: Vec3 | null;
  /** How far apart the hands are: the width of what they hold (m), 0 with nothing in them. */
  apart: number;
}

/** The circle they take up on the floor, and how tall they are (m). */
export const PERSON = { r: 0.27, tall: 1.75 };

export const standing = (): PersonMemory => ({ at: { x: 0, y: 0, yaw: 0 }, walked: 0, speed: 0, does: 'stands', since: 0, hands: null, apart: 0 });

/** What others meet of them. */
export const bodySolid = ({ at }: PersonMemory): Solid => ({ part: 'person', shape: 'drum', at: { ...at, z: 0 }, size: [2 * PERSON.r, 2 * PERSON.r, PERSON.tall], moves: true });
