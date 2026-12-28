/** Which arm does a job best: the one to take, then all that can do it from the cheapest on, and those that can't. */
import { best } from '../../../app/site/compare/advice';
import { type Compared, busyIn, triedIn } from '../../../app/site/compare/comparison';
import type { Trials } from '../../../app/site/compare/trials';
import { type Able, isAble } from '../../../app/site/compare/tried';
import { pricedOn } from '../../../core/cost/words';
import { h, replace } from '../../dom/h';
import { ICON, icon } from '../../widgets/icons';
import type { Say } from '../../widgets/note';
import { hide, say } from '../run/row';
import { type ArmRow, armRow } from './row';
import { jobOf, leftOf, saysOf, shownIn, unableIn } from './words';

export interface Comparing {
  trials: Trials;
  /** The robot whose job it is comes into view. */
  see(key: string): void;
  undo(): void;
  note: Say;
}

export function comparePane({ trials, see, undo, note }: Comparing): HTMLElement {
  const { comparison } = trials, rows = new Map<string, ArmRow>();
  let open = '', was: Compared | null = null, pick: Able | null = null;

  const put = (its: Able) => {
    const { key } = comparison.now!;
    trials.put(its);
    see(key);
    note(`The ${its.title} stands there now.`, { label: 'Undo', run: undo });
  };
  const button = (label: string, run: () => void, cls = 'button.tb') => h(cls as 'button', { onclick: run }, label);
  const close = h('button.icon-btn', { title: 'Close the comparison', 'aria-label': 'Close the comparison', onclick: () => comparison.end() }, icon(ICON.close));
  const job = h('p.note'), lead = h('b'), told = h('span'), take = button('Put it there', () => pick && put(pick), 'button.tb.primary'), rest = button('Stop', () => comparison.rest()), again = button('Compare again', () => trials.compare(comparison.now!.key));
  const box = h('div.site-verdict', { 'aria-live': 'polite' }, lead, told, take, rest, again), list = h('div.site-arms');
  const more = button('', () => comparison.more()), left = h('span'), next = h('p.note.site-untried', {}, more, left);
  const outs = h('summary'), out = h('ul'), cannot = h('details', {}, outs, out), prices = h('p.note');
  const el = h('div.section.site-compare', { hidden: true }, h('header', {}, h('span.cap', {}, 'Which arm to take'), close), job, box, list, next, cannot, prices);

  const rowOf = (its: Compared['arms'][number]): ArmRow => {
    const { id } = its, there = rows.get(id), made = there ?? armRow({ open: () => { open = open === id ? '' : id; render(); }, put, again: () => comparison.again(its) });
    if (!there) rows.set(id, made);
    return made;
  };

  const render = () => {
    const { now } = comparison;
    hide(el, !now);
    if (!now) return void ((was = null), rows.clear());
    if (now !== was) {
      open = '';
      rows.clear();
      replace(list);
      replace(out);
      cannot.open = false;
    }
    was = now;
    const { stale } = trials, all = triedIn(now), able = all.filter(isAble), busy = busyIn(now).length > 0, here = trials.armAt(now.key), its = busy ? null : best(all, here), after = busy || stale ? null : leftOf(now), unable = unableIn(now);
    pick = its;
    say(job, jobOf(now));
    const [first, ...then] = stale ? ['The stage has changed since.'] : saysOf(now, here);
    say(lead, first);
    say(told, then.map((s) => ` ${s}`).join(''));
    el.classList.toggle('stale', stale);
    say(take, its?.arm === here ? 'Move it there' : 'Put it there');
    hide(take, stale || !its || trials.isThere(its));
    hide(rest, stale || !busy);
    hide(again, !stale);
    const shown = shownIn(now, here), most = Math.max(1, ...able.map((a) => a.rate));
    for (const a of shown) rowOf(a).show(a, { tool: now.tool, here: a.id === here, there: typeof a.goes === 'object' && 'place' in a.goes && trials.isThere(a.goes), best: a.id === its?.arm, most, stale, open: open === a.id });
    const els = shown.map((a) => rows.get(a.id)!.el);
    if (els.length !== list.childElementCount || els.some((e, i) => e !== list.children[i])) list.replaceChildren(...els);
    hide(next, !after);
    say(more, after?.label ?? '');
    say(left, after?.says ?? '');
    hide(cannot, !unable.length);
    if (unable.length !== out.childElementCount) replace(out, ...unable.map(({ title, why }) => h('li', {}, h('b', {}, title), h('small', {}, why))));
    say(outs, `${unable.length} can’t do it`);
    say(prices, pricedOn(able.flatMap((a) => a.parts)));
  };
  trials.onChange(render);
  render();
  return el;
}
