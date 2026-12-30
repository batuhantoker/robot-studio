/** What came of looking for places for robots that bring things and can't get to all of them from where they stand. */
import type { Place } from '../../../core/site/robots/spot/look';

/** By their keys: where one goes, or why there is no place for it. */
export type Gives = Readonly<Record<string, Place | string>>;

export const ended = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`);

/** The robots that go somewhere, and those that there is no place for. */
export const sorted = (gives: Gives): { moved: string[]; left: string[] } => ({ moved: Object.keys(gives).filter((key) => typeof gives[key] !== 'string'), left: Object.keys(gives).filter((key) => typeof gives[key] === 'string') });

export const noneTold = (name: string, why: string): string => ended(`Found no place for ${name}: ${why[0].toLowerCase()}${why.slice(1)}`);

export const movedTold = ([name, ...more]: readonly string[]): string => (more.length ? `${more.length + 1} robots get to everything from their new places.` : `${name} gets to everything from its new place.`);

/** In short, for robots with these names. */
export function freedTold(gives: Gives, nameOf: (key: string) => string): string {
  const { moved, left: [first, ...more] } = sorted(gives);
  return [...(moved.length ? [movedTold(moved.map(nameOf))] : []), ...(first ? [noneTold(`${nameOf(first)}${more.length ? ` and ${more.length} more` : ''}`, gives[first] as string)] : [])].join(' ');
}
