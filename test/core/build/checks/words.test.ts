import { describe, expect, it } from 'vitest';
import { cm, kg, list, sum } from '@/core/build/checks/words';

describe('weights and lengths in words', () => {
  it('quotes a stated weight as it was stated', () => {
    expect([75, 12.5, 0.75, 5].map(kg)).toEqual(['75 kg', '12.5 kg', '0.75 kg', '5 kg']);
  });

  it('rounds a sum, but never so far that it stops reading as over the limit', () => {
    expect([95.7, 5.94, 0.154].map((v) => sum(v))).toEqual(['96 kg', '5.9 kg', '0.15 kg']);
    expect(sum(95.7, 75)).toBe('96 kg');
    expect(sum(75.3, 75)).toBe('75.3 kg');
    expect(sum(5.04, 5)).toBe('5.04 kg');
    expect(sum(75.002, 75)).toBe('75.002 kg');
  });

  it('gives lengths in whole centimetres, never as nothing', () => {
    expect([0.124, 1.2, 0.001].map(cm)).toEqual(['12 cm', '120 cm', '1 cm']);
  });

  it('strings a list together', () => {
    const said = [[], ['the arm'], ['the arm', '5 kg'], ['the arm', 'the tool', '5 kg']].map((items) => list(items));
    expect(said).toEqual(['', 'the arm', 'the arm and 5 kg', 'the arm, the tool and 5 kg']);
    expect(list(['ahead', 'behind', 'to the left'], 'or')).toBe('ahead, behind or to the left');
  });
});
