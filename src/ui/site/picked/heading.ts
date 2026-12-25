/** The head of the settings: a drawing, the name to type over, and in small how it is doing and what it can be told now. */
import { called } from '../../../core/site/edit/change';
import { LIMITS } from '../../../core/site/saved';
import type { State } from '../../../core/site/run/behaviour';
import { h } from '../../dom/h';
import { ICON, icon } from '../../shell/icons';
import type { Desk } from '../desk';
import { itemArt, robotArt } from './drawing';
import { keyed } from './keyed';
import { type Part, type Picked, nameOf } from './picked';
import { type Status, doingOf, statusOf } from './status';

const DOT: Record<State, string> = { works: 'go', waits: '', blocked: 'wait', off: 'off' };

/** Changed only when it differs, so that a hand on a button or a mark in a text isn't lost. */
const say = (el: HTMLElement, text: string) => el.textContent !== text && (el.textContent = text);

/** The name, typed over. Left empty, the thing goes back to the one it had by itself. */
function nameBox({ site }: Desk): Part {
  let typed = false, now: Picked['thing'];
  const own = () => (now ? called({ ...now.item, name: undefined }) : '');
  const el = h('input', { maxLength: LIMITS.name, autocomplete: 'off', 'aria-label': 'Its name' });
  el.spellcheck = false;
  const settle = (keep: boolean) => {
    const name = el.value.trim(), next = name === own() ? '' : name, change = typed && keep && now && next !== (now.item.name ?? '') ? now.item.id : null;
    typed = false;
    el.value = now ? called(now.item) : '';
    if (change) site.edit(change, { name: next });
  };
  el.addEventListener('input', () => (typed = true));
  el.addEventListener('blur', () => document.hasFocus() && settle(true));
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    settle(e.key === 'Enter');
    el.blur();
  });
  return {
    el,
    update({ thing }) {
      now = thing;
      const name = thing ? called(thing.item) : '';
      el.placeholder = own();
      el.title = `${name}. Click to give it another name.`;
      if (!typed && el.value !== name) el.value = name;
    },
  };
}

export function heading(desk: Desk): Part & { tick(): void } {
  const { site, robots } = desk;
  let now: Picked | null = null, art = '', status: Status = { text: '' };
  const tile = h('span.built-tile'), name = nameBox(desk), title = h('b');
  const dot = h('i.site-dot'), text = h('span'), all = h('button.site-link', { title: keyed('Select the whole line', '⌘A'), onclick: () => site.pick(...(status.line ?? [])) }, 'Select all');
  const small = h('small', {}, text, all), orders: HTMLButtonElement[] = [], doing = h('span.site-now', {}, dot, small);
  const order = () => h('button.tb', { onclick: (e: Event) => { site.plant.tell(now!.ids[0], (e.currentTarget as HTMLButtonElement).value); tick(); } });

  const tick = () => {
    if (!now?.ids.length) return;
    const { ids, thing, robot } = now;
    status = thing ? statusOf(site.plant, ids[0]) : robot ? doingOf(robots.doing(robot.key), robot.active) : { text: ids.map((id) => nameOf(desk, id)).join(', ') };
    say(text, status.text);
    small.title = status.text;
    dot.hidden = !status.state;
    dot.className = `site-dot ${status.state ? DOT[status.state] : ''}`;
    all.hidden = !status.line;
    const can = thing ? site.plant.orders(ids[0]) : [];
    while (orders.length < can.length) doing.append((orders[orders.length] = order()));
    orders.forEach((b, i) => {
      b.hidden = i >= can.length;
      if (b.hidden) return;
      b.value = can[i].id;
      b.title = can[i].label;
      say(b, can[i].label);
    });
  };

  const close = h('button.icon-btn', { title: keyed('Let go', 'Esc'), 'aria-label': 'Let go', onclick: () => site.pick() }, icon(ICON.close));
  return {
    el: h('header', {}, tile, h('div', {}, h('span.site-title', {}, name.el, title), doing), close),
    tick,
    update(next) {
      now = next;
      const kind = next.thing?.kind, drawn = kind?.id ?? (next.robot ? 'robot' : '');
      if (drawn !== art) tile.replaceChildren(...(kind ? [itemArt(kind.id)] : drawn ? [robotArt()] : []));
      art = drawn;
      tile.hidden = !drawn;
      name.el.hidden = !next.thing;
      title.hidden = !!next.thing;
      say(title, next.name);
      name.update(next);
      doing.classList.toggle('can', !!kind?.runs?.orders);
      tick();
    },
  };
}
