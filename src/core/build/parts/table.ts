/** The bases and arms a robot can be built from, by catalog id. */
import decks from './decks.json';
import feet from './feet.json';
import ratings from './ratings.json';
import speeds from './speeds.json';
import type { ArmPart, BasePart, Deck, Foot, Rating, Speeds } from './types';

const DECKS = decks as unknown as Record<string, Deck>;
const FEET = feet as unknown as Record<string, Foot>;
const RATINGS = ratings as Record<string, Rating>;
const SPEEDS = speeds as Record<string, Speeds>;

// Ids can come from a link: own keys only, or "constructor" would be a part.
const own = <T>(table: Record<string, T>, id: string): T | null => (Object.hasOwn(table, id) ? table[id] : null);

export function basePart(id: string): BasePart | null {
  const deck = own(DECKS, id);
  return deck && { id, deck, rating: own(RATINGS, id) };
}

export function armPart(id: string): ArmPart | null {
  const foot = own(FEET, id);
  return foot && { id, foot, rating: own(RATINGS, id), speeds: own(SPEEDS, id) };
}

export const BASE_IDS = Object.keys(DECKS);
export const ARM_IDS = Object.keys(FEET);
