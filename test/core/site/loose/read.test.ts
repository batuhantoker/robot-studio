import { describe, expect, it } from 'vitest';
import { looseFrom } from '@/core/site/loose/read';

const wrong = (raw: unknown): string[] => looseFrom(raw, 'crate').wrong;

describe('a loose good that somebody wrote down', () => {
  it('is taken as it is, with its fields in our order', () => {
    const { data, wrong: none } = looseFrom({ mass: 12, color: '#d9822b', size: [0.5, 0.4, 0.3], steel: false, name: 'Crate', like: 'tote', many: 'crates of fruit', one: 'crate of fruit' }, 'crate');
    expect([JSON.stringify(data), none]).toEqual(['{"like":"tote","name":"Crate","one":"crate of fruit","many":"crates of fruit","size":[0.5,0.4,0.3],"mass":12,"steel":false,"color":"#d9822b"}', []]);
  });

  it.each<[string, unknown, string]>([
    ['is nothing at all', 12, 'crate is written down as { "like": "tote", "size": [0.5, 0.4, 0.3], "mass": 12 }.'],
    ['is like nothing', { size: [0.5, 0.4, 0.3] }, 'crate is written down as { "like": "tote", "size": [0.5, 0.4, 0.3], "mass": 12 }.'],
    ['is like something else', { like: 'car' }, 'crate: like is carton, box, tote, blank, bar or parcel, not “car”.'],
    ['has a field nobody knows', { like: 'tote', height: 3 }, 'crate has no “height”. It has like, name, one, many, size, mass, steel and color.'],
    ['is too large', { like: 'tote', size: [0.8, 0.4, 0.3] }, 'crate can’t be 0.8 × 0.4 × 0.3 m. What lies loose goes from 0.03 × 0.03 × 0.02 m to 0.6 × 0.4 × 0.3 m.'],
    ['is too small', { like: 'tote', size: [0.1, 0.02, 0.1] }, 'crate can’t be 0.1 × 0.02 × 0.1 m. What lies loose goes from 0.03 × 0.03 × 0.02 m to 0.6 × 0.4 × 0.3 m.'],
    ['is round and longer than wide', { like: 'bar', size: [0.2, 0.1, 0.1] }, 'crate is round, so it is as wide as it is long, as in [0.1, 0.1, 0.2].'],
    ['has two numbers for its size', { like: 'tote', size: [0.2, 0.1] }, 'crate: size is three numbers in metres above 0, as in [0.6, 0.05, 1.7], not [0.2,0.1].'],
    ['is too heavy', { like: 'tote', mass: 80 }, 'crate: mass goes from 0.01 to 50 kg, not 80.'],
    ['has a color by its name', { like: 'tote', color: 'red' }, 'crate: color is a color as in “#c9cdd1”, not “red”.'],
    ['is steel in words', { like: 'tote', steel: 'yes' }, 'crate: steel is true or false, not “yes”.'],
  ])('is told when it %s', (_, raw, says) => {
    expect(wrong(raw)).toEqual([says]);
    expect(looseFrom(raw, 'crate').data).toBeNull();
  });

  it('is told all that is wrong with it at once', () => {
    expect(wrong({ like: 'barrel', size: [2, 0.4, 0.3], mass: 900 }).map((w) => w.split(',')[0])).toEqual(['crate: like is carton', 'crate: mass goes from 0.01 to 50 kg', 'crate can’t be 2 × 0.4 × 0.3 m. What lies loose goes from 0.03 × 0.03 × 0.02 m to 0.6 × 0.4 × 0.3 m.']);
    expect([wrong({ like: 'barrel', size: [0.2, 0.1, 0.1] }), wrong({ like: 'bar', size: 'large' })].map((all) => all.length)).toEqual([1, 1]);
  });
});
