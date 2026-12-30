/** What is built on a line is the same all along it: at its places, on the conveyors that bring parts for them, and in the booth round one. */
import { into } from '../../frames';
import { kindOf } from '../../kinds';
import { type Layout, type Placed, layout as laidOut } from '../../layout';
import { builtAt } from '../../line/built';
import { NONE } from '../../line/places/start';
import { knows, productOf, products } from '../../products/all';
import { type OwnData, type Owns, isLike } from '../../products/own/data';
import { idOf } from '../../products/own/id';
import { ownFrom } from '../../products/own/read';
import { stateAs } from '../../products/steps';
import { LIMITS } from '../../saved';
import type { Item, Site } from '../../types';
import { changed, differing } from '../change';
import { caughtUp, handedOut } from './brings';
import { joined } from './joined';

const isPlace = (p: Placed | undefined): boolean => !!p?.ports.some((q) => q.line);

/** Whether a place stands in a booth: that has no ports, and brings nothing. */
function isRound({ item, kind, it: { set } }: Placed, place: Placed): boolean {
  const { x, y } = into(item.at, place.item.at);
  return 'product' in kind.fields && !kind.ports && !kind.brings && Math.abs(x) < Number(set.length) / 2 && Math.abs(y) < Number(set.width) / 2;
}

/** All that has to do with the same line as one of its things. */
export function alongWith(layout: Layout, id: string): Set<string> {
  const { items, site: { robots = [] } } = layout, one = items.get(id)!, places = [...items].filter(([, p]) => isPlace(p));
  const jobs = robots.map(({ set }) => ({ from: String(set?.from ?? ''), on: String(set?.on ?? '') })).filter(({ from, on }) => items.get(from)?.kind.brings && isPlace(items.get(on)));
  const starts = isPlace(one) ? [id] : one.kind.brings ? jobs.filter((j) => j.from === id).map((j) => j.on) : places.filter(([, p]) => isRound(one, p)).map(([at]) => at);
  const line = joined(layout, starts), brings = jobs.filter((j) => line.has(j.on)).map((j) => j.from), round = [...items].filter(([, p]) => places.some(([at, q]) => line.has(at) && isRound(p, q))).map(([at]) => at);
  return new Set([id, ...line, ...brings, ...round]);
}

/** Whether both are built in the same steps. */
export const isAlike = (one: string, other: string): boolean => productOf(one).steps.join() === productOf(other).steps.join();

/** Something else is built on the line of this thing: whatever is on it at the start is as far on as it was, and what goes on is handed out to the conveyors anew. */
export function builds(layout: Layout, id: string, what: string): Site {
  const to = productOf(what), line = alongWith(layout, id), isOther = !isAlike(builtAt(layout, id).id, what), site = [...line].reduce((site, one) => {
    const { set } = layout.items.get(one)!.it, from = productOf(set.product);
    const states = ['first', 'what'].filter((k) => k in set && set[k] !== NONE).map((k) => [k, stateAs(from, String(set[k]), to)] as const);
    return changed(site, one, { set: { ...Object.fromEntries(states), product: to.id } });
  }, layout.site);
  return isOther ? caughtUp(laidOut([...handedOut(laidOut(site), line)].reduce((now, [from, brings]) => changed(now, from, { set: { brings } }), site)), line) : site;
}

/** With these products of its own. Where a stage can't keep that many, those go first that nothing here builds, the oldest before the others; `stays` is about to be built. */
export function withOwns({ products: _, ...site }: Site, owns: Owns, stays = ''): Site {
  const all = Object.entries(owns), isBuilt = (id: string) => id === stays || site.items.some((i) => i.set.product === id);
  let over = all.length - LIMITS.products;
  const kept = all.filter(([id]) => isBuilt(id) || over-- <= 0);
  return kept.length ? { ...site, products: Object.fromEntries(kept) } : site;
}

/** How what is built there is written down on this stage. */
export const dataOf = ({ products: owns = {} }: Site, product: string): OwnData => owns[product] ?? { like: product };

/** What is built on this line gets another shape, name or colors, wherever else it is built too. A ready-made one stays as it is: from now on the stage has one like it. */
export function reshaped(layout: Layout, id: string, raw: OwnData): Site {
  const { site } = layout, { products: owns = {} } = site, was = String(layout.items.get(id)!.it.set.product), { data } = ownFrom(raw, products(), was);
  if (!data) return site;
  // Only like one, and in nothing different from it.
  const isPlain = isLike(data) && Object.keys(data).length === 1, to = isPlain ? data.like : idOf(data);
  if (to === was) return site;
  knows({ [to]: data });
  const now: [string, OwnData][] = isPlain ? [] : [[to, data]], all = Object.entries(owns).flatMap((own) => (own[0] === was ? now : [own])), next = withOwns(site, Object.fromEntries(was in owns ? all : [...all, ...now]), to);
  const isIt = (i: Item) => i.id === id || (was in owns && i.set.product === was);
  if (was in owns && isAlike(was, to)) return { ...next, items: next.items.map((i) => (isIt(i) ? { ...i, set: differing(kindOf(i.kind)!, { ...i.set, product: to }) } : i)) };
  // A line at a time, each with all that has to do with it.
  return next.items.filter(isIt).reduce((now, i) => { const all = laidOut(now); return all.items.get(i.id)!.it.set.product === to ? now : builds(all, i.id, to); }, next);
}
