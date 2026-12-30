/** What is wrong on a stage, in words, and what would put it right. */
import type { Site } from '../types';

/** Words, and things and robots that are named in them, by their id or key. */
export type Words = readonly (string | { id: string })[];

export interface Problem {
  /** It stays the same for as long as the problem is there. */
  id: string;
  /** `wrong` can't be, `care` is probably not meant. */
  level: 'wrong' | 'care';
  words: Words;
  /** What its button says. */
  label?: string;
  /** Sites that may put it right, the best first; each is only worked out when it is asked for. */
  tries?: readonly (() => Site)[];
  /** The one that may come in its place, by its id: what is missing next. */
  leads?: string;
  /** Nothing is changed: these are brought into view. */
  shows?: readonly string[];
  /** A robot, by its key, that may do its job from another place. */
  seeks?: string;
  /** A place of a line, by its id, where the robots may get to more from other places. */
  eases?: string;
}

/** The things a problem is about, in the order it names them. */
export const about = ({ words }: Pick<Problem, 'words'>): string[] => words.flatMap((w) => (typeof w === 'string' ? [] : [w.id]));

/** The same for two things whichever comes first. */
export const pair = (what: string, a: string, b: string): string => `${what}:${[a, b].sort().join(':')}`;

/** As people say it: 8 cm, or 4 mm. */
export const length = (m: number): string => (m < 0.0095 ? `${Math.max(1, Math.round(m * 1000))} mm` : `${Math.round(m * 100)} cm`);
