/** What something with goods on it says: how many there are, and of what. */
import { type Good, wordsOf } from '../../goods';
import { PART, counted } from '../../products/words';
import type { Say } from '../../run/behaviour';

/** "12 cartons"; "5 parts" when they are of more than one kind. */
export function amount(goods: readonly Pick<Good, 'what'>[]): string {
  const [first] = goods;
  if (!first) return 'Empty';
  return counted(goods.length, goods.every((g) => g.what === first.what) ? wordsOf(first.what) : PART);
}

/** What it remembers of its goods, to be able to say it. */
export interface Count {
  on: number;
  text: string;
  /** There is no room for more like them. */
  full: boolean;
}

export const noGoods = (): Count => ({ on: 0, text: amount([]), full: false });

/** Count again when goods have gone, or one has been `laid`; `full` says whether there is no room for more like them. */
export function count(m: Count, goods: readonly Good[], laid?: Good, full?: () => boolean): void {
  if (!laid && m.on === goods.length) return;
  m.full = goods.length > 0 && !!full?.();
  [m.on, m.text] = [goods.length, `${amount(goods)}${m.full ? ', full' : ''}`];
}

/** Full or empty, it waits: held up is whoever brings or fetches something. */
export const sayCount = ({ text }: Count): Say => ({ state: 'waits', text });
