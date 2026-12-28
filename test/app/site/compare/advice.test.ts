/** Which arm to take, in words that hold for whatever was tried. */
import { describe, expect, it } from 'vitest';
import { advice, best } from '@/app/site/compare/advice';
import type { Able, Tried } from '@/app/site/compare/tried';

const able = (title: string, rate: number, low: number, high = low, unpriced = 0): Able => ({
  arm: title, title, rate, works: 0.4, verdict: `${title} keeps up.`, place: { at: { x: 0, y: 0, yaw: 0 }, stand: 0 }, parts: [], cost: { low, high, estimate: false, unpriced },
});
const FAST = able('Fast', 170, 60000, 90000), GOOD = able('Good', 164, 50000, 60000), SLOW = able('Slow', 120, 30000), NO: Tried = { arm: 'no', title: 'No', why: 'Can’t reach Belt' };
const EVEN = 'What is within 10% of the most counts as the same.';

describe('the arm to take', () => {
  it('is the one of the quickest that costs least, and one that costs even less is told', () => {
    expect(best([FAST, NO, SLOW, GOOD])).toBe(GOOD);
    expect(advice([SLOW, NO, GOOD, FAST])).toEqual([
      'Take the Good: of the 2 that make the most, it costs the least.', 'With it: Good keeps up.', 'The Slow costs the least of all, and makes 29% less than the quickest.', EVEN,
    ]);
    expect(advice([GOOD, FAST])).toEqual(['Take the Good: of the 2 that make the most, it costs the least.', 'With it: Good keeps up.', EVEN]);
    expect([advice([GOOD, FAST], 'Good')[0], advice([FAST, SLOW], 'Fast')[0], advice([GOOD, FAST], 'Fast')[0]]).toEqual(['Keep the Good: of the 2 that make the most, it costs the least.', 'Keep the Fast: it makes the most.', 'Take the Good: of the 2 that make the most, it costs the least.']);
  });

  it('stays the one that is there while another is no better', () => {
    const [one, twin] = [able('One', 165, 50000), able('Twin', 164, 50000)], all = [one, twin, FAST];
    expect([best(all), best(all, 'Twin'), best(all, 'Fast')]).toEqual([one, twin, one]);
    expect(advice(all, 'Twin')).toEqual(['Keep the Twin: of the 3 that make the most, it costs the least.', 'With it: Twin keeps up.', EVEN]);
  });

  it('is clear where only one is that quick, or none can do it', () => {
    expect(advice([FAST, SLOW]).slice(0, 2)).toEqual(['Take the Fast: it makes the most.', 'With it: Fast keeps up.']);
    expect(advice([NO, FAST])).toEqual(['Only the Fast can do it.', 'With it: Fast keeps up.']);
    expect(advice([FAST])).toEqual(['With it: Fast keeps up.']);
    expect([advice([NO]), best([NO]), best([])]).toEqual([['None of them can do it.'], null, null]);
  });

  it('has a price where one of them has, and else it says that none is known', () => {
    const [a, b] = [able('A', 164, 0, 0, 1), able('B', 165, 0, 0, 1)];
    expect(advice([a, FAST])).toEqual(['Take the Fast: of the 2 that make the most, it costs the least.', 'With it: Fast keeps up.', 'What the A costs isn’t known.', EVEN]);
    expect(advice([a, b, FAST])[2]).toBe('What the B and A cost isn’t known.');
    expect(advice([a, b])).toEqual(['The B and A make the most. What they cost isn’t known.', EVEN]);
  });
});
