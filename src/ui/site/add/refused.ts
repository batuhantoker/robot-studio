/** Why a kind can't be added to a stage as it is. */
import { fullNote } from '../../../core/site/edit/landing/where';
import { FULL } from '../../../core/site/edit/place';
import type { Kind } from '../../../core/site/kind';
import type { Site } from '../../../core/site/types';

export interface Refusal {
  /** One is there already, and there is one at most. */
  by: 'there' | 'full';
  says: string;
}

export function refused({ id, label, single }: Pick<Kind, 'id' | 'label' | 'single'>, { items }: Pick<Site, 'items'>): Refusal | null {
  if (single && items.some((i) => i.kind === id)) return { by: 'there', says: `There is a ${label.toLowerCase()} already.` };
  return items.length < FULL ? null : { by: 'full', says: fullNote };
}
