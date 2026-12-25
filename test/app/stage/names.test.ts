/** What a stop is called in the panels. */
import { describe, expect, it } from 'vitest';
import { stopText } from '@/app/stage/names';
import { hitFloor, met } from '../../support/line-robots';

describe('a stop in words', () => {
  const names = new Map([['a', 'UR5e'], ['b', 'UR5e (2)']]);

  it('names both robots, or the one that ran into something by itself', () => {
    expect(stopText(met('a', 'b'), names)).toBe('UR5e · hand ↔ UR5e (2) · arm');
    expect(stopText(hitFloor('b'), names, 'a')).toBe('UR5e (2) · link ↔ floor');
    expect(stopText(hitFloor('gone'), names)).toBe('gone · link ↔ floor');
  });

  it('leaves out the name of the robot whose panel it is in', () => {
    expect(stopText(hitFloor('a'), names, 'a')).toBe('link ↔ floor');
    expect(stopText(met('a', 'b'), names, 'a')).toBe('UR5e · hand ↔ UR5e (2) · arm');
  });
});
