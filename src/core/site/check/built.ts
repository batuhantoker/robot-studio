/** Lines on which not everything is for the same product, and places that are too short for theirs. */
import { adjusted } from '../edit/lines/adjust';
import { builds } from '../edit/lines/built';
import { type Layout, end } from '../layout';
import { builtAt } from '../line/built';
import { leastOf } from '../line/places/box';
import { aOf } from '../products/words';
import { type Problem, pair } from './problem';

/** Lengths are set in steps of this (m). */
const STEP = 0.1;

function joints(layout: Layout): Problem[] {
  return [...layout.items].flatMap(([id, { ports }]) => ports.filter((p) => p.line).flatMap((p) => layout.next.get(end(id, p.id))?.item ?? []).map((to) => [id, to] as const)).flatMap(([id, to]) => {
    const [a, b] = [builtAt(layout, id), builtAt(layout, to)];
    return a !== b ? [{ id: pair('built', id, to), level: 'wrong', words: [{ id }, ` sends ${a.many}, but `, { id: to }, ` is made for ${b.many}.`], label: `Build ${a.many} there too`, tries: [() => builds(layout, to, a.id)] }] : [];
  });
}

/** What a robot takes from its conveyor has to go onto what is built where it stands. */
function parts(layout: Layout): Problem[] {
  return (layout.site.robots ?? []).flatMap(({ set }) => {
    const [from, on] = [String(set?.from), String(set?.on)], isJob = layout.items.get(from)?.kind.brings && layout.items.get(on)?.kind.stops, [a, b] = [builtAt(layout, from), builtAt(layout, on)];
    return isJob && a !== b ? [{ id: pair('built', from, on), level: 'wrong', words: [{ id: from }, ` brings parts of ${aOf(a)}, but ${b.many} stop at `, { id: on }, '.'], label: `Bring parts of ${aOf(b)}`, tries: [() => builds(layout, on, b.id)] }] : [];
  });
}

function short(layout: Layout): Problem[] {
  return [...layout.items].flatMap(([id, { ports, solids, it: { set } }]) => {
    if (!ports.some((p) => p.line)) return [];
    const product = builtAt(layout, id), least = Math.ceil(leastOf(product, solids.some((s) => s.part === 'housing')) / STEP - 1e-6) * STEP;
    return Number(set.length) < least - STEP / 2 ? [{ id: `short:${id}`, level: 'wrong', words: [{ id }, ` is too short for ${aOf(product)}. It takes ${least.toFixed(1)} m.`], label: 'Make it longer', tries: [() => adjusted(layout, id, { length: +least.toFixed(1) })] }] : [];
  });
}

export const built = (layout: Layout): Problem[] => [...joints(layout), ...parts(layout), ...short(layout)];
