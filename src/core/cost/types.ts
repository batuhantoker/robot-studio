/** What parts cost to buy. */

/** Of a new one, in US dollars, without tax and freight. */
export interface Price {
  /** The lowest and the highest that dealers show, or what others like it cost. */
  low: number;
  high: number;
  /** No dealer shows a price for it. */
  estimate?: true;
  source: string;
  also?: string[];
  /** The day it was looked up. */
  seen: string;
  note?: string;
}

/** A line of a parts list. */
export interface Part {
  id: 'base' | 'arm' | 'tool' | 'stand' | 'fence' | 'safety';
  name: string;
  /** Why it is needed, or what there is to know about it. */
  note: string;
  /** Null where nothing is known of it. */
  price: Price | null;
}

export interface Total {
  low: number;
  high: number;
  /** Part of it is one. */
  estimate: boolean;
  /** So many parts have no price, and aren't in it. */
  unpriced: number;
}
