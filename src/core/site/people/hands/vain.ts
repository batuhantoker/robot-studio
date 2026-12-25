/** Where somebody's hands have got stuck: they don't try the same again and again, and longer and longer pauses go by between two tries. */
import type { Layout } from '../../layout';
import type { Pose, Spot } from '../../types';
import type { Deed, Walker } from '../walk/walker';

/** The first pause and the longest one (s); after so many places on an item they leave all of it alone, and so near to each other two places are the same one (m). */
const FIRST = 4, LONGEST = 40, PLACES = 3, SAME = 0.1;

type Try = Pick<Deed, 'stand' | 'to'>;

interface Vain {
  tries: Try[];
  until: number;
}

/** By person and item. When something is moved on the stage their hands may get through. */
const kept = new WeakMap<Layout, Map<string, Vain>>();
const key = (now: Walker, item: string): string => `${now.id} ${item}`;

const isSame = (a: Pick<Spot, 'x' | 'y'>, b: Pick<Spot, 'x' | 'y'>): boolean => Math.hypot(a.x - b.x, a.y - b.y) < SAME;

export function getsNowhere(now: Walker, { item, stand, to }: Deed): void {
  const { time, around: { layout } } = now, all = kept.get(layout) ?? new Map<string, Vain>(), tries = [...(all.get(key(now, item))?.tries ?? []), { stand, to }];
  kept.set(layout, all.set(key(now, item), { tries, until: time + Math.min(FIRST * 2 ** (tries.length - 1), LONGEST) }));
}

export const getsSomewhere = (now: Walker, item: string): void => void kept.get(now.around.layout)?.delete(key(now, item));

/** Whether they leave a place alone for now that they would reach for from `stand`; without a place, whether they leave that stand alone. */
export function isVain(now: Walker, item: string, stand: Spot, to?: Pose): boolean {
  const vain = kept.get(now.around.layout)?.get(key(now, item));
  return !!vain && now.time < vain.until && (vain.tries.length >= PLACES || vain.tries.some((t) => isSame(t.stand, stand) && (!to || (isSame(t.to, to) && Math.abs(t.to.z - to.z) < SAME))));
}
