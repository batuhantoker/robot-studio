/** Another thing of the stage: from a menu of those that fit, or with a click on it. */
import { called } from '../../../../core/site/edit/change';
import type { ItemField } from '../../../../core/site/kind';
import type { Layout } from '../../../../core/site/layout';
import { h } from '../../../dom/h';
import { icon } from '../../../shell/icons';
import { choose } from '../choosing';
import { AIM } from '../drawing';
import { menu } from './menu';
import { type Row, type Subject, rowOf } from './row';

/** Made once, for it takes longer to make than to sort with. */
const byName = new Intl.Collator(undefined, { numeric: true });

/** Those that fit, by their names, and at the end none. */
export function choices({ items }: Layout, { takes }: Pick<ItemField, 'takes'>, own: string): [id: string, name: string][] {
  const fit = [...items].filter(([id, { kind }]) => id !== own && takes(kind)).map(([id, { item }]): [string, string] => [id, called(item)]);
  return [...fit.sort(([, a], [, b]) => byName.compare(a, b)), ['', 'Nothing yet']];
}

export function itemRow(f: ItemField, { desk, id, set }: Subject): Row {
  let all: [string, string][] = [], now = '', giveUp: (() => void) | null = null;
  const list = menu(f.label, [], set), fits = (other: string) => !!other && all.some(([o]) => o === other);
  const asking = (stop: (() => void) | null) => {
    giveUp = stop;
    aim.classList.toggle('on', !!stop);
    aim.setAttribute('aria-pressed', String(!!stop));
  };
  const ask = () => {
    if (giveUp) return giveUp(), asking(null);
    asking(choose(desk, fits, (other) => {
      asking(null);
      if (other) set(other);
    }));
  };
  const aim = h('button.icon-btn', { title: 'Click it on the stage', 'aria-label': `${f.label}: click it on the stage`, 'aria-pressed': 'false', onclick: ask }, icon(AIM));
  const el = rowOf(f, h('div.site-which', {}, list.el, aim)), point = () => desk.point?.((el.matches(':hover, :focus-within') && now) || null);
  for (const type of ['pointerenter', 'pointerleave', 'focusin', 'focusout']) el.addEventListener(type, point);
  return {
    el,
    update(v) {
      const next = choices(desk.site.plant.layout, f, id), was = now;
      if (String(next) !== String(all)) list.offer(next);
      all = next;
      now = fits(String(v)) ? String(v) : '';
      list.set(now);
      aim.disabled = all.length < 2;
      if (now !== was && el.matches(':hover, :focus-within')) point();
    },
  };
}
