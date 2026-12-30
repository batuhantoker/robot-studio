/** Reads a loose good that somebody has written down. What can't be is told in words, and then there is none. */
import { type Check, type Checks, NAMES, color, number, oneOf, read, three } from '../file/checks';
import { isObject } from '../file/words';
import { across } from '../products/words';
import { looseIds } from './all';
import type { LooseData } from './data';
import { LARGEST, LEAST, WEIGHS, isRound } from './make';

const steel: Check = (v) => typeof v !== 'boolean' && 'is true or false';
const FIELDS: Checks = { like: oneOf(looseIds()), ...NAMES, size: three(0.001, 100), mass: number(...WEIGHS, 'kg'), steel, color };

/** `who` is what it is called in the file. */
export function looseFrom(raw: unknown, who: string): { data: LooseData | null; wrong: string[] } {
  if (!isObject(raw) || !('like' in raw)) return { data: null, wrong: [`${who} is written down as { "like": "tote", "size": [0.5, 0.4, 0.3], "mass": 12 }.`] };
  const wrong: string[] = [], data = read<LooseData>(raw, FIELDS, ['like'], who, wrong), { like } = data, size = data.size && !FIELDS.size(data.size) ? data.size : undefined;
  if (size?.some((v, k) => v < LEAST[k] || v > LARGEST[k])) wrong.push(`${who} can’t be ${across(size, 3)}. What lies loose goes from ${across(LEAST)} to ${across(LARGEST)}.`);
  else if (size && !FIELDS.like(like) && isRound(like) && size[0] !== size[1]) wrong.push(`${who} is round, so it is as wide as it is long, as in [0.1, 0.1, 0.2].`);
  return { data: wrong.length ? null : data, wrong };
}
