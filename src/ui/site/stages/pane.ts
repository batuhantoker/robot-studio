/** The user's stages: a new one, theirs to open, copy and delete, and ready-made ones to start from. */
import { addSite, freshSite, isWaiting, loadSites, onSitesElsewhere } from '../../../app/site/storage';
import type { Site } from '../../../core/site/types';
import { CHECK, COPY, TRASH } from '../../builder/parts/icons';
import { h, replace } from '../../dom/h';
import { icon } from '../../shell/icons';
import type { Ready } from '../add/ready';
import type { Desk } from '../desk';
import { group } from '../group';
import { drawn } from '../icons';
import { deleting } from './deleting';
import { contentOf, goneText, nextName } from './names';
import { planOf } from './plan';

export interface StagesPane {
  el: HTMLElement;
  /** Fill it with what there is now; for someone at the keyboard the focus goes there. */
  show(byKey: boolean): void;
}

/** The second click of a double one isn't meant for what stands there by then. */
const single = (act: () => void) => (e: MouseEvent) => e.detail < 2 && act();

/** Theirs that have something on them. The open one is as it stands here, whatever another tab has made of it. */
function yours(open: Site): Site[] {
  const all = loadSites().map((s) => (s.id === open.id ? open : s));
  return (all.includes(open) ? all : [open, ...all]).filter((s) => s.items.length);
}

export function stagesPane(desk: Desk, close: (byKey: boolean) => void, ready: readonly Ready[]): StagesPane {
  const { store, site } = desk, list = h('div.site-kept');
  const show = (next: Site) => {
    // Its things may have the same ids as those that are picked here.
    site.pick();
    const gone = goneText(site.open(next));
    // All of it, wherever the camera was on the last one.
    desk.see();
    if (gone) desk.note(gone);
  };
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
    const names = yours(store.state.site).map((s) => s.name), { name } = freshSite();
    show(freshSite(names.includes(name) ? nextName(name, names) : name));
    close(!e.detail);
  };
  const bin = deleting(desk, () => yours(store.state.site), show, fill);

  const fresh = h('button.tb.primary', { title: 'An empty stage for the robots that are here', onclick: begin }, '+ New stage');
  const mine = group('Yours', list), others = group('Ready-made', h('div.site-ready', {}, ...ready.map(({ id, name, plan, open }) =>
    h('button.site-card', { dataset: { id }, title: 'Open a copy of it', onclick: (e: MouseEvent) => { open(); close(!e.detail); } }, drawn(plan), h('b', {}, name)))));
  mine.firstElementChild?.append(h('span.cap.mu', {}, 'Saved in this browser'));
  others.firstElementChild?.append(h('span.cap.mu', {}, 'Opens as a copy'));
  others.hidden = !ready.length;

  const el = h('div.site-stages', { hidden: true, role: 'group', 'aria-label': 'Your stages' },
    h('div.site-asks', {}, h('b', {}, 'Stages'), h('button.tb', { title: 'Back to the open one  ( Esc )', onclick: (e: MouseEvent) => close(!e.detail) }, 'Done')),
    h('div.site-scroll', {}, h('div.row', {}, fresh), mine, others));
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
      fill();
      if (byKey) (list.querySelector<HTMLElement>('.on button') ?? fresh).focus();
    },
  };
}
