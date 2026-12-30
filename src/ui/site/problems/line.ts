/** What is wrong on the stage, one thing at a time at its top left, with the button that puts it right. */
import type { Wrong } from '../../../app/site/problems/wrong';
import { type Problem, about } from '../../../core/site/check/problem';
import { h } from '../../dom/h';
import { whileStaging } from '../../shell/staging';
import type { Desk } from '../desk';
import { nameOf } from '../picked/picked';
import { type Finds, findsFor } from './finds';

const TIMES_A_SECOND = 5;

export function mountProblems(host: HTMLElement, desk: Desk, wrong: Wrong): void {
  const { site, store, trials } = desk, says = h('span'), more = h('button.site-more', { title: 'Show the next one', onclick: () => step() }), act = h('button.tb', { onclick: () => press() });
  const el = h('div.site-problem', { hidden: true }, h('i'), h('p', { role: 'status' }, says, more), act);
  let all: Problem[] = [], shown: Problem | null = null, text = '', finds: Finds | null = null, mends = false;
  host.append(el);

  const goTo = (id: string) => {
    site.pick(id);
    desk.show(id);
  };
  const word = (w: string | { id: string }) => (typeof w === 'string' ? w : h('button', { onclick: () => goTo(w.id), onpointerenter: () => desk.point(w.id), onpointerleave: () => desk.point(null) }, nameOf(desk, w.id)));

  const show = (next: Problem | null) => {
    const words = next ? next.words.map((w) => (typeof w === 'string' ? w : nameOf(desk, w.id))).join('') : '', same = next?.id === shown?.id && words === text;
    [shown, text, el.hidden] = [next, words, !next];
    desk.blame(next?.level === 'wrong' ? about(next) : []);
    if (!next) return;
    more.hidden = all.length < 2;
    more.textContent = `+${all.length - 1} more`;
    finds = findsFor(desk, next, all);
    const label = finds?.label ?? next.label ?? '';
    [act.title, act.disabled] = [finds?.title ?? '', !!finds && !!trials.places.looking];
    if (act.textContent !== label) act.textContent = label;
    if (!same) {
      mends = !finds && !next.shows && !!wrong.mend(next);
      el.dataset.level = next.level;
      says.replaceChildren(...next.words.map(word));
    }
    act.hidden = !label || !(finds || next.shows || mends);
  };
  const step = () => {
    const i = all.findIndex((p) => p.id === shown?.id);
    show(all[(i + 1) % all.length] ?? null);
  };
  const press = () => {
    if (!shown) return;
    if (finds) return void finds.run();
    if (shown.shows) return desk.show(...shown.shows);
    const better = wrong.mend(shown), { items } = site.plant.layout, added = better?.items.filter((i) => !items.has(i.id)).map((i) => i.id) ?? [];
    if (better) site.change(better);
    // What has come may stand anywhere.
    if (added.length) desk.see(...added);
    look();
  };
  const look = () => {
    all = wrong.look(performance.now());
    show(all.find((p) => p.id === shown?.id) ?? all[0] ?? null);
  };

  whileStaging(store, () => () => show(null));
  site.watch(() => store.state.mode === 'stage' && look(), TIMES_A_SECOND);
}
