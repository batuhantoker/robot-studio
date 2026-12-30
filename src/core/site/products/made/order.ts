/** The order in which a product comes about, how far one may have come at the start of the line, and what conveyors bring for it. */
import type { PartSet } from '../product';
import { capital } from '../words';
import { boxed } from './body';
import type { PartData, ProductData } from './data';
import { around, shuts, sideOf } from './faces';

/** What is done to the whole, and what one is called after it. */
const WHOLE: Readonly<Record<string, string>> = { welded: 'Welded', primed: 'Primed', painted: 'Painted', checked: 'Checked' };

export const isWork = (step: string): boolean => step in WHOLE;

/** "Side wall" for 'side-wall'. */
export const labelOf = (name: string, { label }: Pick<PartData, 'label'> = {}): string => label ?? capital(name.replaceAll('-', ' '));

/** Tells which parts another one shuts in once it is on. */
export function shutBy(parts: ProductData['parts']): (by: string) => string[] {
  const boxes = Object.entries(parts).map(([name, part]) => ({ name, part, box: boxed(part.at, part.size) })), whole = around(boxes.map(({ box }) => box)), sides = boxes.map(({ part }) => sideOf(part, whole));
  return (by) => { const { box } = boxes.find(({ name }) => name === by)!; return boxes.filter((b, i) => b.name !== by && shuts(box, b.box, sides[i])).map(({ name }) => name); };
}

/** As it is written down. Else first what is welded, then the coats, then the rest, and nothing before what it would shut in. */
export function orderOf({ parts, welds = [], steps }: Pick<ProductData, 'parts' | 'welds' | 'steps'>): string[] {
  if (steps) return [...steps];
  const all = Object.keys(parts), body = all.filter((name, i) => !i || welds.some(({ part, to }) => part === name || to === name)), left = all.filter((name) => !body.includes(name)), rest: string[] = [], shut = shutBy(parts);
  while (left.length) rest.push(...left.splice(Math.max(0, left.findIndex((by) => !shut(by).some((name) => left.includes(name)))), 1));
  return [...body, ...(welds.length ? ['welded', 'primed', 'painted'] : []), ...rest, 'checked'];
}

/** What a part waits for, unless that is written down: what is done to the whole last before it, or else the first part, and all that it shuts in. */
export function afterOf(name: string, order: readonly string[], shut: readonly string[]): string[] {
  const at = order.indexOf(name), before = order.slice(0, at);
  return at ? [before.filter(isWork).at(-1) ?? order[0], ...before.slice(1).filter((step) => shut.includes(step))] : [];
}

/** Those that are on when it gets its coats; all that come later have their own. */
export const isCoated = (name: string, order: readonly string[]): boolean => order.indexOf(name) < order.indexOf('painted');

export function statesOf({ parts }: Pick<ProductData, 'parts'>, order: readonly string[]): [step: string, label: string][] {
  const last = order.filter((step) => !isWork(step)).at(-1), welded = order.indexOf('welded');
  return order.map((step, i) => {
    if (isWork(step)) return [step, WHOLE[step]];
    if (step === last && i) return [step, 'Finished'];
    return [step, !i ? labelOf(step, parts[step]) : i === welded - 1 ? 'Not welded yet' : `With ${labelOf(step, parts[step]).toLowerCase()}`];
  });
}

/** What sits this near to the middle of the line can be put on from either side (m). */
const ASIDE = 0.05;

/** Those that are written down; all that goes on after the body has been welded, by the side that a robot has to stand on; and each part by itself. The first one is there from the start. */
export function setsOf({ parts, sets: own = {} }: Pick<ProductData, 'parts' | 'sets'>, order: readonly string[], aside: (part: string) => number): Record<string, PartSet> {
  const later = order.slice(Math.max(1, order.indexOf('welded') + 1)).filter((step) => !isWork(step)), sets: Record<string, PartSet> = {};
  for (const [name, its] of Object.entries(own)) sets[name] = { label: labelOf(name), parts: its };
  const [left, right] = [later.filter((name) => aside(name) > -ASIDE), later.filter((name) => aside(name) < ASIDE)];
  if (left.length > 1) sets.left = { label: 'All on the left', called: 'Left pieces', parts: left };
  if (right.length > 1 && right.some((name, i) => name !== left[i])) sets.right = { label: 'All on the right', called: 'Right pieces', parts: right };
  // First what is put on last: what is welded on comes in with the body more often.
  for (const name of [...later, ...order.slice(1).filter((step) => !isWork(step) && !later.includes(step))]) sets[name] = { label: labelOf(name, parts[name]), parts: [name] };
  return sets;
}
