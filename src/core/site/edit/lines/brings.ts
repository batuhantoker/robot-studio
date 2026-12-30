/** What the conveyors at a line bring, handed out anew: each what goes on from its robot's side and by then, first of all what no other one brings; and how far on units are there at the start. */
import type { EffectorKind } from '../../../robot/schema/types';
import { into } from '../../frames';
import { type Layout, runningOrder } from '../../layout';
import { reached } from '../../line/along';
import { builtAt } from '../../line/built';
import { productOf } from '../../products/all';
import type { PartSet } from '../../products/product';
import { nozzleBy } from '../../robots/line/fit/glued';
import { BOLTS, wearsOf } from '../../surface/tools';
import type { Placement, Site } from '../../types';
import { changed } from '../change';

/** What sits this near to the middle of the line can be put on from either side (m). */
const ASIDE = 0.05;
/** A nozzle that is further off than that is somebody else's (m). */
const NOZZLE = 3.5;

const wears = ({ set }: Placement) => wearsOf(set?.tool as EffectorKind | undefined);

/** `line` are all things that have to do with it. It names a set for each conveyor that a robot there takes from. */
export function handedOut(layout: Layout, line: ReadonlySet<string>): Map<string, string> {
  const { items, site: { robots = [] } } = layout, places = runningOrder(layout).filter((id) => line.has(id)).reverse(), crew = (id: string) => robots.filter((r) => r.set?.on === id);
  const { steps, parts, sets } = builtAt(layout, places[0]), found = new Map<string, string>(), had = new Set([steps[0]]);
  /** At which place each step is done to the whole. */
  const done = new Map<string, number>(), does = (step: string, n: number) => void (done.has(step) || done.set(step, n));
  places.forEach((id, n) => {
    const { kind, it } = items.get(id)!, deeds = crew(id).map((r) => wears(r)?.does);
    for (const step of kind.does?.(it) ?? []) step in parts ? had.add(step) : does(step, n);
    if (deeds.includes('weld')) does('welded', n);
    if (deeds.includes('paint')) does('painted', n);
  });
  /** In the order of its steps: not before what is to be done first, nor after what comes later. */
  const isDue = (part: string, n: number): boolean => [...done].every(([step, at]) => !steps.includes(step) || (steps.indexOf(part) < steps.indexOf(step) ? n <= at : n >= at));
  /** Whether its robot has what fixes them. */
  const isHeld = ({ parts: all }: PartSet, r: Placement): boolean =>
    all.every((p) => (parts[p].by === 'bolts') === (wears(r) === BOLTS) && (parts[p].by !== 'glue' || nozzleBy(layout, [r.at.x, r.at.y, 0], NOZZLE)));
  const brought = new Set<string>();
  places.forEach((id, n) => crew(id).forEach((r) => {
    const from = String(r.set?.from), side = Math.sign(into(items.get(id)!.item.at, r.at).y);
    if (!items.get(from)?.kind.brings || found.has(from)) return;
    const near = Object.entries(sets).filter(([, { parts: all }]) => all.every((p) => parts[p].hold.p[1] * side > -ASIDE)), held = near.filter(([, set]) => isHeld(set, r));
    /** What is new here, then what somebody else brings as well, then what does no harm as it is on already. */
    const worth = ({ parts: all }: PartSet): number => {
      const fresh = all.filter((p) => !brought.has(p)).length;
      return all.every((p) => isDue(p, n) && !had.has(p)) ? (fresh ? 1e4 + 100 * fresh - all.length : 100 + all.length) : (fresh && 0.5) - all.filter((p) => !had.has(p)).length;
    };
    const [best] = (held.length ? held : near).sort(([, a], [, b]) => worth(b) - worth(a));
    if (!best) return;
    found.set(from, best[0]);
    best[1].parts.forEach((p) => brought.add(p));
  }));
  return found;
}

/** What stands at a place at the start has all that is done before that place, and nothing that is still to come. */
export function caughtUp(layout: Layout, line: ReadonlySet<string>): Site {
  return [...line].reduce((now, id) => {
    const { product, first } = layout.items.get(id)!.it.set, { steps, states } = productOf(product), all = states.map(([step]) => steps.indexOf(step)), was = steps.indexOf(String(first));
    if (was < 0) return now;
    const [least, most] = reached(layout, id).map((to) => all.filter((i) => i <= to).at(-1) ?? all[0]), is = Math.min(Math.max(was, least), most);
    return is === was ? now : changed(now, id, { set: { first: steps[is] } });
  }, layout.site);
}
