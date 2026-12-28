/** What is read while it changes: a sentence has to hold for a moment before it shows, and a number doesn't follow every wobble. */
import type { Tally } from '../../../core/site/run/counts/tally';
import type { Verdict } from '../../../core/site/run/counts/verdict';

/** So many times in a row, at four looks a second. */
const LOOKS = 4;
/** How far the rate has to move away from the whole number that stands there. */
const APART = 0.7;
/** By fewer that have gone out, how many that makes an hour is off by a tenth and more. */
const SURE = 15;

/** What a sentence says apart from its numbers. */
const gist = ({ words }: Verdict): string => JSON.stringify(words.map((w) => (typeof w === 'string' ? w.replace(/\d+/g, '0') : w)));

/** Takes the sentence of every look, and gives back the one to show. With `now` that is the new one. */
export function steadily(): (next: Verdict, now?: boolean) => Verdict {
  let shown: Verdict | null = null, last = '', looks = 0;
  return (next, now = false) => {
    const its = gist(next);
    looks = its === last ? looks + 1 : 1;
    last = its;
    if (!shown || now || looks >= LOOKS || its === gist(shown)) shown = next;
    return shown;
  };
}

type Rated = Pick<Tally, 'rate' | 'went'>;
const told = new WeakMap<Rated, number>();

/** Parts an hour as a whole number, the same one in the bar and in the column, and about how many while few have gone out. */
export function rateOf(tally: Rated): string {
  const { rate, went } = tally, was = told.get(tally) ?? 0, now = Math.abs(rate - was) > APART ? Math.round(rate) : was;
  told.set(tally, now);
  return now && went < SURE ? `≈${Number(now.toPrecision(2))}` : String(now);
}
