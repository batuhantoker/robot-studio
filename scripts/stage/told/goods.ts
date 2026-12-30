/** What lies loose on conveyors, shelves and pallets, and how a stage's own is written down. */
import { type SiteFile, textOf } from '@/core/site/file/write';
import { looseIds, looseOf } from '@/core/site/loose/all';
import { LARGEST, LEAST, WEIGHS } from '@/core/site/loose/make';
import { across } from '@/core/site/products/words';
import { table } from './counts';

/** A stage with one of its own, to go by. */
export const EXAMPLE: SiteFile = {
  goods: { crate: { like: 'tote', name: 'Fruit crate', size: [0.5, 0.4, 0.3], mass: 12, color: '#d9822b' } },
  things: { 'infeed-1': { place: [0, 0], what: 'crate' }, 'pallet-1': { place: [3, 0], load: 'crate', layers: 3 } },
};

export function goodsTold(): string {
  const rows = looseIds().map((id) => { const { size, mass } = looseOf(id)!; return [id, across(size, 3), `${mass} kg`]; });
  return `${table([['good', 'long, wide, high', 'weighs'], ...rows], 'llr')}

One of your own is like one of these, from ${across(LEAST)} to ${across(LARGEST)}
and from ${WEIGHS[0]} to ${WEIGHS[1]} kg. A stage that has one, written down:

${textOf(EXAMPLE)}`.trimEnd();
}
