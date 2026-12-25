/** What happened on the stage, in words for a screen reader: what is selected, what it joined, where it went, what is gone. */
import { called } from '../../core/site/edit/change';
import { type Layout, type Placed, end } from '../../core/site/layout';
import { h } from '../dom/h';
import type { Desk } from './desk';
import { shown } from './picked/numbers';
import { nameOf } from './picked/picked';
import { floorOf } from './picked/status';

export interface Heard {
  layout: Layout;
  picked: readonly string[];
}

/** A key held down and a line being drawn are told once they rest (ms). */
const RESTS_MS = 400;

const things = (n: number): string => `${n} things`;

/** What it is joined to, end to end. */
const besides = ({ next, from }: Layout, { item, ports }: Placed): string[] =>
  ports.flatMap(({ id }) => [next, from].flatMap((to) => to.get(end(item.id, id))?.item ?? []));

const moved = (was: Placed | undefined, now: Placed | undefined): boolean => !!was && !!now && was.item.at !== now.item.at;

/** What is new since then, empty when nothing is. `name` knows the things and the robots that are there now. */
export function told(was: Heard, now: Heard, name: (id: string) => string): string {
  const [old, { items }] = [was.layout.items, now.layout], anew = String(was.picked) !== String(now.picked);
  if (was.layout.site.id !== now.layout.site.id) return `${now.layout.site.name}, ${things(items.size)}`;
  const gone = [...old.values()].filter(({ item }) => !items.has(item.id)), fresh = [...items.keys()].filter((id) => !old.has(id));
  if (gone.length) return `Deleted ${gone.length > 1 ? things(gone.length) : called(gone[0].item)}`;
  if (fresh.length > 1) return `Added ${things(fresh.length)}`;
  const { length } = now.picked;
  if (!fresh.length && length > 1) return anew ? `${things(length)} selected` : now.picked.some((id) => moved(old.get(id), items.get(id))) ? `${things(length)} moved` : '';
  const id = fresh[0] ?? now.picked[0], thing = items.get(id), before = old.get(id);
  if (!id) return anew ? 'Nothing selected' : '';
  if (!thing) return anew ? `${name(id)} selected` : '';

  const joins = besides(now.layout, thing).filter((other) => !before || !besides(was.layout, before).includes(other)).map(name);
  const floor = floorOf(thing), at = moved(before, thing) ? `now at ${shown(+thing.item.at.x.toFixed(2))}, ${shown(+thing.item.at.y.toFixed(2))}` : '';
  const size = !before || anew || floorOf(before) !== floor ? floor : '', head = fresh.length ? `Added ${name(id)}` : anew ? `${name(id)} selected` : name(id);
  const more = [size, anew ? '' : at, (!before || !anew) && joins.length ? `joined to ${joins.join(' and ')}` : ''].filter(Boolean);
  return anew || more.length ? [head, ...more].join(', ') : '';
}

export function mountVoice(over: HTMLElement, desk: Desk): void {
  const { store, site, editing } = desk, el = h('p.unseen', { 'aria-live': 'polite' }), here = (): Heard => ({ layout: site.plant.layout, picked: store.state.picked });
  let was = here(), timer = 0;
  const later = () => {
    clearTimeout(timer);
    timer = window.setTimeout(say, RESTS_MS);
  };
  const say = () => {
    if (editing.now.doing) return later();
    const now = here(), text = store.state.mode === 'stage' ? told(was, now, (id) => nameOf(desk, id)) : '';
    was = now;
    if (text) el.textContent = text;
  };
  store.on(['site', 'picked'], later);
  over.append(el);
}
