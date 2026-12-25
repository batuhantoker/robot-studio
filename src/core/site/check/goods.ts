/** Which goods come to each thing, and machines that get what they can't work on. */
import { bringsOf, few, plural, supplied } from '../edit/landing/machine';
import { GOODS, type GoodId } from '../goods';
import { kindOf, made } from '../kinds';
import { type Layout, type Placed, end } from '../layout';
import type { Problem } from './problem';

const isGood = (what: string | null): what is GoodId => !!what && what in GOODS;

/** What starts on it. */
const starts = (p: Placed): GoodId[] => [...new Set([bringsOf(p), ...(p.kind.stock?.(p.it) ?? []).map((g) => g.what)])].filter(isGood);

/** Whether goods like this can leave by a port: a split that sends one kind aside keeps the two ways apart. */
function leavesBy({ it: { set: { sends } } }: Placed, port: string, what: GoodId): boolean {
  return typeof sends !== 'string' || !isGood(sends) || (sends === what) === (port === 'side');
}

/** What is refused by each thing that only takes certain goods: what a conveyor brings, and by hand what there is if none of it will do. */
export function refused(layout: Layout): Map<string, GoodId[]> {
  const { items, next } = layout, people = [...items.values()].filter((p) => p.kind.group === 'people');
  const seen = new Set<string>(), queue = [...items.values()].flatMap((p) => starts(p).map((what) => ({ id: p.item.id, what })));
  const bad = new Map<string, Set<GoodId>>(), offered = new Map<string, { what: GoodId; fits: boolean }[]>();
  const note = (id: string, what: GoodId) => bad.set(id, (bad.get(id) ?? new Set()).add(what));
  for (const { id, what } of queue) {
    const p = items.get(id)!, known = `${id} ${what}`;
    if (seen.has(known)) continue;
    seen.add(known);
    for (const port of p.ports) {
      const to = port.way === 'out' && leavesBy(p, port.id, what) ? items.get(next.get(end(id, port.id))?.item ?? '') : undefined;
      if (!to) continue;
      if (to.kind.takes && !to.kind.takes.includes(what)) note(to.item.id, what);
      else queue.push({ id: to.item.id, what });
    }
    for (const { it: { set } } of people) {
      const to = items.get(String(set.at === id ? set.to : set.from === id ? set.at || set.to : ''));
      if (!to || to.item.id === id) continue;
      const fits = !to.kind.takes || to.kind.takes.includes(what);
      offered.set(to.item.id, [...(offered.get(to.item.id) ?? []), { what, fits }]);
      if (fits) queue.push({ id: to.item.id, what });
    }
  }
  for (const [id, all] of offered) if (!all.some((o) => o.fits)) all.forEach((o) => note(id, o.what));
  return new Map([...bad].map(([id, all]) => [id, [...all]]));
}

export function goods(layout: Layout): Problem[] {
  return [...refused(layout)].map(([id, all]) => {
    const takes = layout.items.get(id)!.kind.takes!, { site } = supplied(layout, layout.site, id, takes, true), fed = site.items.find((i, n) => i !== layout.site.items[n]);
    const brings = fed && String(made(kindOf(fed.kind)!, fed).set.what);
    return {
      id: `goods:${id}`, level: 'care', words: [{ id }, ` takes ${few.format(takes.map(plural))}, but ${few.format(all.map(plural))} come.`],
      ...(brings && { label: `Bring ${plural(brings as GoodId)}`, tries: [() => site] }),
    };
  });
}
