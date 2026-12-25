/** The Build tab of a robot built from parts: the parts, what they come to together, and the list to choose another one from. */
import { NO_TOOL, keptTool, partCards, partRows, partsInfo } from '../../../app/library/builder/parts';
import { catalog } from '../../../app/library/catalog';
import type { Builds } from '../../../app/library/edit/builds';
import { linkParams } from '../../../app/library/link/built';
import { mineSaved } from '../../../app/library/storage';
import type { Store } from '../../../app/state/store';
import type { LibraryEntry, StudioState } from '../../../app/state/types';
import { checkBuild } from '../../../core/build/checks/check';
import { measuredOn } from '../../../core/build/checks/measured';
import { onTable } from '../../../core/build/checks/reach';
import { type Part, loadoutOf } from '../../../core/build/choices';
import type { RobotBuild } from '../../../core/build/recipe';
import { PURPOSES } from '../../../core/purpose/table';
import { h } from '../../dom/h';
import { deckView } from './deck/view';
import { outlineOf } from './drawings/part';
import { figureRows } from './figures';
import { heading } from './heading';
import { partList } from './list/list';
import { loadField } from './load';
import { partNotes } from './notes';
import { partPath } from './path';
import { says } from './says';

const ONE: Record<Part, string> = { base: 'a base', arm: 'an arm', tool: 'a tool' };
const NO_LONGER = { level: 'stop', part: 'base', short: '', text: 'One of its parts can’t be built with any more. Choose another one.' } as const;

export interface PartsPanel {
  /** Opens the list for one of the parts of the robot in control. */
  choose(part: Part): void;
}

export function mountPartsPanel(host: HTMLElement, store: Store<StudioState>, builds: Builds, remove: () => void): PartsPanel {
  let id = '', open: Part | null = null, listed: Part | null = null, trouble = '';
  /** The part last changed, until the robot with it stands on the stage. */
  let coming: { part: Part; version: number } | null = null;
  /** What the figures shown are of: the robot in control, or one with its arm where it is being dragged. */
  let judged: RobotBuild | null = null;

  const entry = (): LibraryEntry | undefined => store.state.library.find((e) => e.id === store.state.activeId);
  const change = (part: Part, patch: Partial<RobotBuild>) => {
    const before = entry(), version = store.state.sessionVersion;
    builds.change(patch);
    if (entry() === before) return;
    coming = { part, version };
    trouble = '';
    render();
  };
  const judge = (build: RobotBuild) => {
    const l = loadoutOf(build, partsInfo(catalog())), found = l && checkBuild(l, measuredOn(build, store.state.reach));
    judged = build;
    strip.update(found?.findings ?? [NO_LONGER], !!found && found.figures.tip.jolted !== null);
    if (found) figures.update(found.figures, l.arm.foot.reach, onTable(l));
    return l;
  };

  const head = heading({
    rename: (name) => builds.rename(name), duplicate: () => builds.duplicate(), remove,
    link: () => {
      const e = entry()!;
      return `${location.origin}${location.pathname}?${new URLSearchParams(linkParams({ ...e, build: e.build! }, catalog()))}`;
    },
  });
  const path = partPath((part) => choose(open === part ? null : part)), strip = says(), problem = h('p.error', { role: 'alert' });
  const load = loadField((kg) => builds.change({ load: kg })), figures = figureRows(), notes = partNotes(true), note = partNotes(false);
  const deck = deckView((at) => judge({ ...entry()!.build!, at }), (at) => change('arm', { at }));
  const list = partList((row) => open && change(open, row.patch));
  const asks = h('b'), title = h('div.built-asks', {}, asks, h('button.tb', { onclick: () => choose(null) }, 'Done'));
  const whole = h('div.built-whole', {}, load.el, figures.el, deck.el, notes.el), one = h('div.built-one', {}, note.el, list.el);
  const root = h('div.built', { hidden: true }, head.el, title, path.el, strip.el, problem, whole, one);
  host.append(root);

  function choose(part: Part | null): void {
    const left = open;
    open = part;
    render();
    if (!part && left) root.querySelector<HTMLElement>(`[data-part="${left}"]`)?.focus();
  }

  function render(): void {
    const s = store.state, e = entry(), build = e?.build;
    root.hidden = !build;
    document.documentElement.classList.toggle('building', !!build && s.sessionVersion > 0);
    if (!e || !build) {
      [id, judged] = ['', null];
      return;
    }
    if (e.id !== id) {
      [id, open, coming, trouble] = [e.id, null, null, ''];
    }
    const failed = s.draftError && `It could not be put together: ${s.draftError}`;
    if (coming && failed) [coming, trouble] = [null, failed];
    else if (coming && s.sessionVersion !== coming.version) coming = null;
    // Opened from a link, it may never have come to the stage.
    problem.textContent = trouble || (!s.sessionVersion && failed) || (mineSaved() ? '' : 'This browser has no room left to save robots, so this one is gone when you close the page.');

    const cards = partCards(build, catalog()), kept = !!keptTool(build.arm), work = build.purpose && PURPOSES[build.purpose];
    if (open === 'tool' && kept) open = null;
    root.classList.toggle('choosing', !!open);
    head.update(e.title);
    path.update({ cards, kept, open, coming: coming?.part ?? null });
    const l = judge(build);
    whole.classList.toggle('unknown', !l);
    if (open) {
      const rows = partRows(open, build, catalog()), picked = open === 'tool' ? build.tool ?? NO_TOOL : build[open];
      asks.textContent = `Choose ${ONE[open]}`;
      note.update([cards[open]]);
      if (listed === open) list.update(rows, picked);
      else list.open(open, rows, picked, work?.doing ?? null);
    } else {
      load.update(build.load, !!work?.pushes);
      notes.update([cards.base, cards.arm]);
      if (l) deck.update(l.base, l.arm, outlineOf(cards.base), build.at);
    }
    listed = open;
  }

  store.on(['library', 'activeId', 'sessionVersion', 'draftError'], render);
  store.on(['reach'], () => judged && judge(judged));
  // The arrows would go on to the library, which takes them for the next robot.
  root.addEventListener('keydown', (e) => e.key.startsWith('Arrow') && e.stopPropagation());
  addEventListener('keydown', (e) => {
    const at = e.target as HTMLElement;
    if (!open || !root.offsetParent || (!root.contains(at) && at !== document.body)) return;
    if (e.key === 'Escape') choose(null);
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') list.step(e.key === 'ArrowDown' ? 1 : -1);
    else return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  render();
  return { choose };
}
