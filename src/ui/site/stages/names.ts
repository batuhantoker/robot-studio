/** What a stage is called that the user hasn't named, and what is said of one in the list. */
import { LIMITS } from '../../../core/site/saved';
import type { Site } from '../../../core/site/types';

/** After "Machining line" comes "Machining line 2", then 3: the first that nobody has. */
export function nextName(name: string, taken: readonly string[]): string {
  const [, base = name, n = 1] = /^(.*\S) (\d{1,3})$/.exec(name) ?? [];
  for (let i = Number(n) + 1; ; i++) {
    const next = `${base.slice(0, LIMITS.name - 4).trimEnd()} ${i}`;
    if (!taken.includes(next)) return next;
  }
}

/** Whether a stage is called this, or this with a number behind it. */
export const isNamed = (name: string, base: string): boolean => name === base || (name.startsWith(`${base} `) && /^\d{1,3}$/.test(name.slice(base.length + 1)));

const count = (n: number, what: string): string => `${n} ${what}${n === 1 ? '' : 's'}`;

/** "17 things, 1 robot". */
export const contentOf = ({ items, robots = [] }: Site): string => [count(items.length, 'thing'), ...(robots.length ? [count(robots.length, 'robot')] : [])].join(', ');

/** Of its robots, those the library doesn't have; nothing where it has them all. */
export const goneText = (missing: number): string => (missing > 1 ? `${missing} of its robots aren’t in the library.` : missing ? 'One of its robots isn’t in the library.' : '');
