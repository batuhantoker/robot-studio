/** How far on units are along their line: with all that is done to them on the way to a place, and nothing that is still to come. */
import type { EffectorKind } from '../../robot/schema/types';
import { type Good, becomes, changes } from '../goods';
import type { Layout } from '../layout';
import { productIn, productOf } from '../products/all';
import { inOrder, upTo } from '../products/steps';
import { BOLTS, FITS, wearsOf } from '../surface/tools';

/** What a unit gets at one of the places: from that itself, and from the robots there, with whatever their conveyors bring. */
function gets({ items, site: { robots = [] } }: Layout, id: string): string[] {
  const { kind, it } = items.get(id)!, { sets, parts } = productOf(it.set.product);
  return [...(kind.does?.(it) ?? []), ...robots.filter(({ set }) => set?.on === id).flatMap(({ set }) => {
    const wears = wearsOf(set?.tool as EffectorKind | undefined), brings = sets[String(items.get(String(set?.from))?.it.set.brings)]?.parts ?? [];
    return wears?.does === 'weld' ? ['welded'] : wears?.does === 'paint' ? ['painted'] : brings.filter((p) => wears === (parts[p].by === 'bolts' ? BOLTS : FITS));
  })];
}

/** The places that units come through before this one, or go to from there. */
function beyond({ next, from }: Layout, id: string, way: 'in' | 'out'): string[] {
  const all = [id], to = way === 'in' ? from : next;
  for (let at = to.get(`${id}.${way}`)?.item; at && !all.includes(at); at = to.get(`${at}.${way}`)?.item) all.push(at);
  return all.slice(1);
}

/** The numbers of two steps at a place: the last one that a unit has behind it there, and the last one before any that is still to come. It `isThrough` once it only rolls on. */
export function reached(layout: Layout, id: string, isThrough = false): [least: number, most: number] {
  const { steps } = productOf(layout.items.get(id)!.it.set.product), all = (ids: string[]) => ids.flatMap((at) => gets(layout, at)), here = gets(layout, id);
  const had = new Set([...all(beyond(layout, id, 'in')), ...(isThrough ? here : [])]), comes = new Set([...(isThrough ? [] : here), ...all(beyond(layout, id, 'out'))]);
  const before = (i: number) => Math.max(0, (i < 0 ? steps.length : i) - 1);
  return [before(steps.findIndex((s) => !had.has(s))), before(steps.findIndex((s) => comes.has(s) && !had.has(s)))];
}

/** What units have behind them for certain as they come to a place. */
export function comesWith(layout: Layout, id: string): string[] {
  const product = productOf(layout.items.get(id)!.it.set.product);
  return upTo(product, product.steps[reached(layout, id)[0]]);
}

/** Something else is built from now on: a unit is one of those, and has come as far as one does there. */
export function turns(layout: Layout, id: string, unit: Good, isThrough: boolean): void {
  const from = productIn(unit.what), to = productOf(layout.items.get(id)!.it.set.product);
  changes(unit, to);
  if (from.steps.join() === to.steps.join()) return;
  const [least, most] = reached(layout, id, isThrough);
  becomes(unit, inOrder({ steps: to.steps.slice(0, most + 1) }, [...upTo(to, to.steps[least], to.colours[0]), ...unit.done]));
}
