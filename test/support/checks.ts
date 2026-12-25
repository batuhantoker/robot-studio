/** What a stage says is wrong with it, as the user reads it, and what its buttons make of it. */
import { mended, problems } from '@/core/site/check/all';
import type { Problem } from '@/core/site/check/problem';
import { called } from '@/core/site/edit/change';
import type { Robots } from '@/core/site/edit/place';
import { type Layout, layout } from '@/core/site/layout';
import type { Site } from '@/core/site/types';

const laid = (on: Site | Layout): Layout => ('site' in on ? on : layout(on));

/** `Belt ends 8 cm before Belt 2. [Join them]` */
export function told(on: Site | Layout, { words, label }: Problem): string {
  const { items } = laid(on);
  return words.map((w) => (typeof w === 'string' ? w : items.has(w.id) ? called(items.get(w.id)!.item) : w.id)).join('') + (label ? ` [${label}]` : '');
}

export const wrongs = (on: Site | Layout, last: readonly string[] = [], robots: Robots = new Map()): string[] => problems(laid(on), robots, last).map((p) => told(on, p));

/** The stage after its first problem's button; null when that finds nothing. */
export function pressed(on: Site | Layout, last: readonly string[] = [], robots: Robots = new Map()): Site | null {
  const all = laid(on), [first] = problems(all, robots, last);
  return first ? mended(first, all, robots) : null;
}
