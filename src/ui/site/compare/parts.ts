/** The parts of a robot in its place: what each costs, what it is for, and where the price is stated. */
import type { Part } from '../../../core/cost/types';
import { sum } from '../../../core/cost/words';
import { LINK_OUT } from '../../builder/parts/icons';
import { h } from '../../dom/h';
import { icon } from '../../widgets/icons';
import { siteOf } from './words';

const link = (to: string) => h('a', { href: to, target: '_blank', rel: 'noopener', title: 'Where this price is from' }, siteOf(to), icon(LINK_OUT));

export function partsList(parts: readonly Part[]): HTMLElement {
  return h('ul.site-parts', {}, ...parts.map(({ name, note, price }) => {
    const why = [note, price?.note].filter(Boolean).join(' ');
    return h('li', {},
      h('span', {}, h('b', {}, name), h('i', {}, price ? `${price.estimate ? 'about ' : ''}${sum(price)}` : 'not known')),
      why ? h('small', {}, why) : null,
      price ? h('small.from', {}, ...[price.source, ...(price.also ?? [])].map(link)) : null);
  }));
}
