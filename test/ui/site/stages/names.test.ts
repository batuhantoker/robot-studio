import { describe, expect, it } from 'vitest';
import { contentOf, goneText, nextName } from '@/ui/site/stages/names';
import { item, site } from '../../../support/site/made';

describe('the name of another stage', () => {
  it('counts on from its own number to the first that is free', () => {
    expect(nextName('Machining line', ['Machining line'])).toBe('Machining line 2');
    expect(nextName('Machining line', ['Machining line', 'Machining line 2'])).toBe('Machining line 3');
    expect(nextName('My stage 2', ['My stage', 'My stage 2'])).toBe('My stage 3');
    expect(nextName('7', ['7'])).toBe('7 2');
  });

  it('is never longer than a name may be', () => {
    const long = 'Packing line for the new hall behind the old one, second try';
    expect(nextName(long, [long]).length).toBeLessThanOrEqual(60);
    expect(nextName(long, [long])).toMatch(/ 2$/);
  });
});

describe('what is on a stage', () => {
  it('is counted in things and robots', () => {
    const robot = (key: string) => ({ key, entry: 'cad:ur5e', at: { x: 0, y: 0, yaw: 0 } });
    expect(contentOf(site(item('bench-1')))).toBe('1 thing');
    expect(contentOf({ ...site(item('bench-1'), item('bench-2')), robots: [robot('main')] })).toBe('2 things, 1 robot');
    expect(contentOf({ ...site(), robots: [robot('main'), robot('b')] })).toBe('0 things, 2 robots');
  });
});

it('says how many of its robots aren’t here', () => {
  expect([0, 1, 3].map(goneText)).toEqual(['', 'One of its robots isn’t in the library.', '3 of its robots aren’t in the library.']);
});
