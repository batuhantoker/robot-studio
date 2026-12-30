/** The user's stages: a new one, theirs to open, copy and delete, and ready-made ones to start from. */
import { addSite, freshSite, isWaiting, onSitesElsewhere } from '../../../app/site/storage';
import type { Site } from '../../../core/site/types';
import { CHECK, COPY, SAVE, TRASH } from '../../builder/parts/icons';
import { h, replace } from '../../dom/h';
import { icon } from '../../widgets/icons';
import { type Ready, readyCard } from '../add/ready';
import type { Desk } from '../desk';
import { saveStage, stageOpener } from '../files/stage';
import { group } from '../group';
import { drawn } from '../icons';
import { deleting } from './deleting';
import { contentOf, nextName } from './names';
import { freeName, openStage, yours } from './open';
import { planOf } from './plan';

export interface StagesPane {
  el: HTMLElement;
  /** Fill it with what there is now; for someone at the keyboard the focus goes there. */
  show(byKey: boolean): void;
}

/** The second click of a double one isn't meant for what stands there by then. */
const single = (act: () => void) => (e: MouseEvent) => e.detail < 2 && act();

export function stagesPane(desk: Desk, close: (byKey: boolean) => void, ready: readonly Ready[]): StagesPane {
  const { store } = desk, list = h('div.site-kept'), show = (next: Site) => openStage(desk, next);
  const row = (s: Site): HTMLElement => {
    const open = s.id === store.state.site.id, { name } = s;
    const go = (e: MouseEvent) => {
      if (!open) show(s);
      close(!e.detail);
    };
    return h('div.site-stage', { class: open ? 'on' : '', dataset: { id: s.id } },
      icon(CHECK, 'ico built-check'), drawn(planOf(s)),
      h('b', {}, h('button.site-open', { title: open ? `${name} is open` : `Open ${name}`, 'aria-current': open && 'true', onclick: go }, name)),
      h('small', {}, `${isWaiting(s.id) ? 'Not saved, ' : ''}${contentOf(s)}`),
      h('span.row', {},
        h('button.icon-btn', { title: 'Save as a file', 'aria-label': `Save ${name} as a file`, onclick: single(() => saveStage(desk, s)) }, icon(SAVE)),
        h('button.icon-btn', { title: 'Make a copy', 'aria-label': `Copy ${name}`, onclick: single(() => copy(s)) }, icon(COPY)),
        h('button.icon-btn', { title: 'Delete', 'aria-label': `Delete ${name}`, onclick: single(() => bin.drop(s)) }, icon(TRASH))));
  };
  const fill = () => {
    const sites = yours(store.state.site), key = list.querySelector<HTMLButtonElement>('button:focus-visible'), held = key?.closest<HTMLElement>('.site-stage');
    const at = held ? [...list.children].indexOf(held) : 0, which = key && held ? [...held.querySelectorAll('button')].indexOf(key) : 0;
    replace(list, ...sites.map(row), !sites.length && h('p.note', {}, 'None yet. What you build is kept here by itself.'));
    if (!held) return;
    const rows = [...list.querySelectorAll<HTMLElement>('.site-stage')], same = rows.find((r) => r.dataset.id === held.dataset.id);
    (same?.querySelectorAll('button')[which] ?? rows[Math.min(at, rows.length - 1)]?.querySelector('button') ?? fresh).focus();
  };
  const copy = (s: Site) => {
    const name = nextName(s.name, yours(store.state.site).map((o) => o.name));
    if (addSite({ ...s, id: freshSite().id, name }, s.id)) fill();
    else desk.note('This browser has no room left for another stage.');
  };
  const begin = (e: MouseEvent) => {
    show(freshSite(freeName(freshSite().name, store.state.site)));
    close(!e.detail);
  };
  const bin = deleting(desk, () => yours(store.state.site), show, fill), files = stageOpener(desk, () => close(false));

  const fresh = h('button.tb.primary', { title: 'An empty stage for the robots that are here', onclick: begin }, '+ New stage');
  const mine = group('Yours', list), others = group('Ready-made', h('div.site-ready', {}, ...ready.map((r) => readyCard(r, close))));
  mine.firstElementChild?.append(h('span.cap.mu', {}, 'Saved in this browser'));
  others.firstElementChild?.append(h('span.cap.mu', {}, 'Opens as a copy'));
  others.hidden = !ready.length;

  const el = h('div.site-stages', { hidden: true, role: 'group', 'aria-label': 'Your stages' },
    h('div.site-asks', {}, h('b', {}, 'Stages'), h('button.tb', { title: 'Back to the open one  ( Esc )', onclick: (e: MouseEvent) => close(!e.detail) }, 'Done')),
    h('div.site-scroll', {}, h('div.row', {}, fresh, ...files.els), files.told, mine, others));
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') close(true);
    // Held down, it would go through one stage after the other.
    else if (e.key !== 'Enter' || !e.repeat) return;
    e.preventDefault();
    e.stopPropagation();
  });
  // Here ⌘Z brings back a stage: what it would undo on the open one can't be seen.
  addEventListener('keydown', (e) => {
    if (!el.offsetParent || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z' || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select'))) return;
    if (!e.shiftKey) bin.undo();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  onSitesElsewhere(() => el.hidden || fill());
  return {
    el,
    show(byKey) {
      files.clear();
      fill();
      if (byKey) (list.querySelector<HTMLElement>('.on button') ?? fresh).focus();
    },
  };
}
