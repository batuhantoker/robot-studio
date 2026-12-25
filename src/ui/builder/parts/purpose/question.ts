/** "What is it for?" on top of the Build tab: one line that opens into the purposes, and behind each the robots that do it. */
import { type RobotCard, robotsFor } from '../../../../app/library/builder/robots-for';
import { catalog } from '../../../../app/library/catalog';
import type { Builds } from '../../../../app/library/edit/builds';
import type { Store } from '../../../../app/state/store';
import type { StudioState } from '../../../../app/state/types';
import { recipeText } from '../../../../core/build/link';
import { PURPOSES, PURPOSE_IDS, type PurposeId } from '../../../../core/purpose/table';
import { h, replace } from '../../../dom/h';
import { ICON, icon } from '../../../widgets/icons';
import { ARROW } from '../icons';
import { partsRow, purposePicture, purposeRow, robotRow } from './rows';

export interface Question {
  /** Opens it for a new robot. */
  ask(): void;
}

export interface WaysOut {
  /** On with the parts one by one: of a new robot, or of the one in control. */
  byParts(fresh: boolean): void;
  /** Back to where a new robot was asked for. */
  back(): void;
}

const ASKS = 'What is it for?';

export function mountQuestion(host: HTMLElement, store: Store<StudioState>, builds: Builds, out: WaysOut): Question {
  /** What stands open: all purposes, or the robots of one. */
  let open: PurposeId | 'all' | null = null;
  /** Asked for a new robot, not about the one in control. */
  let fresh = false, of = '';
  /** What robots that come complete were chosen for: they have no recipe to keep it in. */
  const taken = new Map<string, PurposeId>();

  const entry = () => store.state.library.find((e) => e.id === store.state.activeId);
  /** Only a robot built from parts can become another one. */
  const adds = () => fresh || !entry()?.build;
  const purpose = (): PurposeId | null => entry()?.build?.purpose ?? taken.get(store.state.activeId) ?? null;

  const line = h('button.built-for', { 'aria-expanded': 'false', onclick: () => show(purpose() ?? 'all', false) });
  const back = h('button.icon-btn.built-back', { title: 'All purposes', 'aria-label': 'All purposes', onclick: () => show('all', fresh, open) }, icon(ARROW));
  const title = h('b'), says = h('p.note'), list = h('div.built-choices', { role: 'group' }), other = partsRow(() => inParts());
  const asked = h('div.built-question', { hidden: true }, h('div.built-asked', {}, back, title, h('button.tb', { onclick: () => close() }, 'Cancel')), says, list, other);
  host.append(line, asked);

  const choices = () => [...asked.querySelectorAll<HTMLElement>('.built-choice:not(:disabled, [hidden])')];
  const close = () => {
    open = null;
    render();
    if (fresh) out.back();
    else line.focus();
  };
  /** `last` gets the focus: the purpose just looked at, or what is chosen now. */
  function show(what: PurposeId | 'all', asNew: boolean, last?: string | null): void {
    [open, fresh, of] = [what, asNew, store.state.activeId];
    render();
    list.scrollTop = 0;
    const rows = choices();
    (rows.find((r) => r.dataset.id === last) ?? rows.find((r) => r.classList.contains('on')) ?? rows[0])?.focus();
  }

  function take({ id, build }: RobotCard, what: PurposeId): void {
    open = null;
    if (!build) {
      taken.set(id, what);
      store.set({ activeId: id });
    } else if (adds()) builds.add(build);
    else builds.change(build);
    render();
    line.focus();
  }

  function inParts(): void {
    const another = adds();
    if (!another) builds.change({ purpose: undefined });
    open = null;
    render();
    out.byParts(another);
  }

  function render(): void {
    const e = entry(), now = purpose();
    // Another robot was picked meanwhile.
    if (open && of !== store.state.activeId) open = null;
    host.classList.toggle('asking', !!open);
    asked.hidden = !open;
    line.hidden = !!open;
    line.setAttribute('aria-expanded', String(!!open));
    replace(line, now && h('span.built-tile', {}, purposePicture(now)), h('span', {}, h('small', {}, now || e?.build ? ASKS : 'New robot for a job'), (now || e?.build) && h('b', {}, now ? PURPOSES[now].name : 'Choose a purpose')), icon(ICON.chevron));
    line.classList.toggle('open-ended', !now);
    if (!open) return;
    const all = open === 'all';
    back.hidden = all;
    other.hidden = !all;
    title.textContent = open === 'all' ? ASKS : PURPOSES[open].name;
    list.setAttribute('aria-label', open === 'all' ? ASKS : `Robots for ${PURPOSES[open].doing}`);
    const robots = open === 'all' ? [] : robotsFor(open, catalog()), what = open;
    says.textContent = open === 'all' ? '' : robots.length ? PURPOSES[open].says : 'None of its robots is in this library.';
    const on = (c: RobotCard) => !fresh && now === open && (c.build ? !!e?.build && recipeText(e.build) === c.id : e?.id === c.id);
    replace(list, ...(what === 'all' ? PURPOSE_IDS.map((id) => purposeRow(id, !fresh && id === now, () => show(id, fresh))) : robots.map((c) => robotRow(c, on(c), () => take(c, what)))));
  }

  asked.addEventListener('keydown', (e) => {
    const rows = choices(), at = rows.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'Escape') {
      if (open === 'all') close();
      else show('all', fresh, open);
    } else if (e.key === 'ArrowDown') rows[Math.min(at + 1, rows.length - 1)]?.focus();
    else if (e.key === 'ArrowUp') rows[Math.max(at - 1, 0)]?.focus();
    else return;
    // The arrows would go on to the library, which takes them for the next robot.
    e.preventDefault();
    e.stopPropagation();
  });
  store.on(['library', 'activeId'], render);
  render();
  return { ask: () => show('all', true) };
}
