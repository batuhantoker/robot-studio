/** A choice of goods: of those that come with the studio, and of a stage's own. */
import type { ChoiceField } from '../kind';
import { capital } from '../products/words';
import { isLoose, looseIds, looseOf } from './all';
import type { Loose } from './make';
import { GOODS } from './ready';

type Asked = Pick<ChoiceField, 'label' | 'hint' | 'when' | 'options' | 'start'>;

/** All that come with the studio. */
export const READY: ChoiceField['options'] = looseIds().map((id) => [id, GOODS[id].label]);

/** `suits` says which of a stage's own can be chosen there; `key` is what the field is called. */
export function goodsField(key: string, field: Asked, suits: (its: Loose) => boolean = () => true): ChoiceField {
  const { options, start } = field, ready = { options, start };
  // "Crates" beside "Cartons", but "Crate" beside "Carton".
  const areMany = options.some(([id, label]) => isLoose(id) && label !== looseOf(id)!.label), goods = (its: Loose) => (!suits(its) ? null : areMany ? capital(its.many) : its.label);
  return {
    type: 'choice', ...field, goods,
    of(set) {
      const its = looseOf(set[key]), label = its && its.id !== its.like && goods(its);
      return label ? { options: [...options, [its.id, label]], start } : ready;
    },
  };
}
