/** Every base, arm or tool to choose from: searched, those that work first, the rest with their reason or left out. */
import { type PartRow, searched } from '../../../../app/library/builder/parts';
import type { Part } from '../../../../core/build/choices';
import { h, replace } from '../../../dom/h';
import { segmented } from '../../../widgets/segmented';
import { type Row, partRow } from './row';

const MANY: Record<Part, string> = { base: 'bases', arm: 'arms', tool: 'tools' };
/** What the two figures of a row are. */
const FIGURES: Record<Part, string> = { base: 'Carries, deck size', arm: 'Lifts, reaches', tool: 'Weighs' };

export interface PartList {
  el: HTMLElement;
  /** Fills the list for a part anew: the picked one, those that work, then the rest. `doing` is what the robot is for. */
  open(part: Part, rows: PartRow[], picked: string, doing: string | null): void;
  /** The same rows after a change, each where it is: what is under the pointer must not move. */
  update(rows: PartRow[], picked: string): void;
  /** Moves on in the list by keyboard; from the search to its first row. */
  step(by: 1 | -1): void;
}

export function partList(pick: (row: PartRow) => void): PartList {
  let part: Part = 'base', all: PartRow[] = [], picked = '', order = new Map<string, number>(), lots = new Map<string, boolean | null>(), rows = new Map<string, Row>(), onlyFits = false;
  const search = h('input.text.search', { type: 'search', spellcheck: false, autocomplete: 'off' });
  const heads = [h('p.built-group', {}, 'Others'), h('p.built-group')];
  const which = h('div.built-which'), figures = h('p.built-figures'), list = h('div.built-choices', { role: 'group' });

  const shown = (): PartRow[] => searched(all, search.value).filter((r) => !onlyFits || !r.why || r.id === picked);
  const count = () => {
    const fits = all.filter((r) => !r.why).length, focused = which.contains(document.activeElement);
    which.hidden = fits === all.length;
    const seg = segmented([['all', `All ${all.length}`], ['fits', `${fits} that fit`]], onlyFits ? 'fits' : 'all', (v) => {
      onlyFits = v === 'fits';
      render();
    });
    replace(which, seg.el);
    if (focused) which.querySelector<HTMLElement>('.on')!.focus();
  };
  /** Why the list is empty, and the way out of it. */
  const nothing = (): HTMLElement => {
    const unfit = searched(all, search.value).length;
    const [why, out] = unfit > 1 ? [`The ${unfit} that match don’t fit. `, 'Show them'] : unfit ? ['The one that matches doesn’t fit. ', 'Show it'] : [`None of the ${MANY[part]} match. `, 'Clear the search'];
    return h('p.note', {}, why, h('button.built-clear', { onclick: () => clear(!!unfit) }, out));
  };
  /** The rows with a heading where those for the work of this robot begin and end. The one on top has none. */
  const grouped = (now: PartRow[]): HTMLElement[] => {
    let last: boolean | null = null;
    return now.flatMap((r) => {
      const { el } = rows.get(r.id)!, lot = lots.get(r.id) ?? null, starts = lot !== null && lot !== last && order.get(r.id) !== 0;
      if (starts) last = lot;
      return starts ? [heads[Number(lot)], el] : [el];
    });
  };
  const render = () => {
    const now = shown();
    for (const r of all) rows.get(r.id)!.update(r, r.id === picked);
    count();
    const els = grouped(now);
    // Left alone when nothing comes or goes, so the row in focus keeps it.
    if (els.length !== list.children.length || els.some((el, i) => list.children[i] !== el)) replace(list, ...els);
    if (!now.length) replace(list, nothing());
  };
  const clear = (unfit: boolean) => {
    if (unfit) onlyFits = false;
    else search.value = '';
    render();
    search.focus();
  };
  search.addEventListener('input', () => {
    render();
    list.scrollTop = 0;
  });
  search.addEventListener('keydown', (e) => {
    const first = shown()[0];
    if (e.key === 'Enter' && first) pick(first);
  });

  return {
    el: h('div.built-list', {}, search, which, figures, list),
    open(next, fresh, id, doing) {
      heads[1].textContent = `For ${doing}`;
      [part, picked] = [next, id];
      all = [...fresh.filter((r) => r.id === id), ...fresh.filter((r) => r.id !== id)];
      order = new Map(all.map((r, i) => [r.id, i]));
      lots = new Map(all.map((r) => [r.id, r.suits]));
      rows = new Map(all.map((r) => [r.id, partRow(part, r, pick)]));
      search.value = '';
      search.placeholder = `Search ${MANY[part]}`;
      search.setAttribute('aria-label', search.placeholder);
      list.setAttribute('aria-label', `All ${MANY[part]}`);
      figures.textContent = FIGURES[part];
      list.dataset.part = part;
      render();
      list.scrollTop = 0;
      if (matchMedia('(pointer: fine)').matches) search.focus({ preventScroll: true });
    },
    update(fresh, id) {
      const place = (r: PartRow) => order.get(r.id) ?? order.size;
      all = [...fresh].sort((a, b) => place(a) - place(b));
      for (const r of all) if (!rows.has(r.id)) rows.set(r.id, partRow(part, r, pick));
      picked = id;
      render();
    },
    step(by) {
      const els = [...list.querySelectorAll<HTMLElement>('.built-choice')], at = els.indexOf(document.activeElement as HTMLElement);
      const from = at >= 0 ? at : document.activeElement === search ? -1 : els.findIndex((el) => el.classList.contains('on'));
      if (from + by < 0) search.focus();
      else els[Math.min(from + by, els.length - 1)]?.focus();
    },
  };
}
