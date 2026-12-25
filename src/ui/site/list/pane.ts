/** What stands on the stage, a row each: the robots, every line the way parts go, and the rest by what it is. */
import { called } from '../../../core/site/edit/change';
import { h } from '../../dom/h';
import type { Desk } from '../desk';
import { group } from '../group';
import { robotSays, thingSays } from '../says';
import { type Group, groupsOf, shapeOf } from './groups';
import { bindHands } from './hands';
import { bindKeys } from './keys';
import { arrange } from './order';
import { moreRobots } from './robots';
import { type Row, rowOf } from './row';

interface Listed {
  el: HTMLElement;
  box: HTMLElement;
  count: HTMLElement;
}

export function listPane(desk: Desk): HTMLElement {
  const { store, site, robots } = desk, { plant } = site;
  const rows = new Map<string, Row>(), groups = new Map<string, Listed>();
  const el = h('div.site-list', { role: 'group', 'aria-label': 'On the stage' }), nothing = h('p.note', {}, 'Nothing else stands here yet.');
  /** The one row that Tab stops at. */
  let stop: HTMLElement | undefined, shape = '';

  const choose = (id: string) => {
    // A robot that is chosen is also the one in control, as with a click on the stage.
    if (robots.robots().some((r) => r.key === id && !r.active)) robots.activate(id);
    site.pick(id);
    desk.see(id);
  };
  const more = moreRobots(desk, (key, byKey) => {
    site.pick(key);
    if (byKey) rows.get(key)?.el.focus();
  });

  const listed = (title: string): Listed => {
    const there = groups.get(title);
    if (there) return there;
    const count = h('span.cap.mu'), box = h('div', { role: 'listbox', 'aria-multiselectable': 'true', 'aria-label': title }), made = { el: group(title, box), box, count };
    made.el.firstElementChild?.append(count);
    if (title === 'Robots') made.el.append(more);
    groups.set(title, made);
    return made;
  };
  const rowFor = (id: string): Row => {
    const row = rows.get(id) ?? rowOf(id, plant.layout.items.get(id)?.item.kind);
    rows.set(id, row);
    return row;
  };

  const all = () => [...el.querySelectorAll<HTMLElement>('.site-group:not(.folded) .site-item')];
  const stopAt = (row = all()[0]) => {
    if (stop) stop.tabIndex = -1;
    stop = row;
    if (row) row.tabIndex = 0;
  };
  const tell = () => {
    if (!el.offsetParent) return;
    for (const [id, row] of rows) row.tell(plant.layout.items.has(id) ? thingSays(plant, id) : robotSays(robots.doing(id)));
  };
  const mark = () => {
    const { picked } = store.state, on = new Set(picked);
    for (const [id, { el: row }] of rows) {
      if (row.classList.contains('on') === on.has(id) && row.ariaSelected) continue;
      row.classList.toggle('on', on.has(id));
      row.setAttribute('aria-selected', String(on.has(id)));
    }
    const last = rows.get(picked.at(-1) ?? '')?.el;
    if (last) stopAt(last);
  };
  /** One alone that is picked is there to be seen, whatever opens under the list. */
  const keepInView = () => {
    const { picked: [id, ...others] } = store.state;
    if (id && !others.length && el.offsetParent) rows.get(id)?.el.scrollIntoView({ block: 'nearest' });
  };

  const fill = (now: readonly Group[]) => {
    const { activeElement } = document, held = activeElement instanceof HTMLElement && el.contains(activeElement) ? activeElement : null;
    const before = all(), at = held ? before.indexOf(held) : -1;
    const ids = new Set(now.flatMap((g) => g.ids));
    for (const id of rows.keys()) if (!ids.has(id)) rows.delete(id);
    arrange(el, [...now.map(({ title, ids: inside }) => {
      const { el: section, box, count } = listed(title);
      count.textContent = title === 'Robots' ? `${inside.length} of ${robots.cap()}` : String(inside.length);
      arrange(box, inside.map((id) => rowFor(id).el));
      return section;
    }), ...(now.length > 1 ? [] : [nothing])]);
    if (!stop?.isConnected) stopAt();
    // Moving a row takes its focus, and one that is gone leaves it to the next one that is still there.
    if (held && document.activeElement !== held) [held, ...before.slice(at + 1), ...before.slice(0, Math.max(at, 0)).reverse()].find((r) => r.isConnected)?.focus();
  };
  const refresh = () => {
    if (store.state.mode !== 'stage') return;
    const standing = robots.robots(), next = `${standing.map((r) => `${r.key} ${r.name}`).join('\n')}\n${shapeOf(plant.layout)}`;
    if (next === shape) return;
    shape = next;
    fill([{ title: 'Robots', ids: standing.map((r) => r.key) }, ...groupsOf(plant.layout)]);
    for (const r of standing) rows.get(r.key)?.call(r.name);
    for (const { item } of plant.layout.items.values()) rows.get(item.id)?.call(called(item));
    mark();
    // Once everyone has heard of it: a robot that has just come is asked for by then.
    queueMicrotask(tell);
  };

  store.on(['site', 'scene', 'library', 'mode'], refresh);
  store.on(['picked'], () => {
    mark();
    // The settings may open first, which leaves less room.
    queueMicrotask(keepInView);
  });
  site.watch(tell);
  new ResizeObserver(() => {
    tell();
    keepInView();
  }).observe(el);
  bindHands(el, desk, choose);
  bindKeys(el, desk, { all, choose, stopAt });
  refresh();
  return el;
}
