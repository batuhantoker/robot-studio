/** The bases and arms a robot can be built from, by catalog id. */
import decks from './decks.json';
import feet from './feet.json';
import ratings from './ratings.json';
import type { ArmPart, BasePart, Deck, Foot, Rating } from './types';

const DECKS = decks as unknown as Record<string, Deck>;
const FEET = feet as unknown as Record<string, Foot>;
const RATINGS = ratings as Record<string, Rating>;

export const basePart = (id: string): BasePart | null => (DECKS[id] ? { id, deck: DECKS[id], rating: RATINGS[id] ?? null } : null);
export const armPart = (id: string): ArmPart | null => (FEET[id] ? { id, foot: FEET[id], rating: RATINGS[id] ?? null } : null);

export const BASE_IDS = Object.keys(DECKS);
export const ARM_IDS = Object.keys(FEET);
