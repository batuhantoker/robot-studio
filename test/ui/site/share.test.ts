/** What is said of a link to the stage. */
import { describe, expect, it } from 'vitest';
import { about } from '@/ui/site/share';

const link = (length: number, ...without: string[]) => ({ link: 'x'.repeat(length), without });

describe('a link to the stage', () => {
  it('needs no words when it is copied and has everything', () => {
    expect(about(link(8000), true)).toBe('');
  });

  it('says which robots it comes without', () => {
    expect(about(link(300, 'My arm'), true)).toBe('Copied without My arm, which is only in this browser.');
    expect(about(link(300, 'My arm', 'Test rig'), true)).toBe('Copied without My arm and Test rig, which are only in this browser.');
    expect(about(link(300, 'A', 'B', 'C'), true)).toBe('Copied without A, B and C, which are only in this browser.');
  });

  it('warns of programs that would cut it', () => {
    const long = 'The link has 8,001 characters, and some programs cut such long links short.';
    expect(about(link(8001), true)).toBe(`Copied. ${long}`);
    expect(about(link(8001, 'My arm'), true)).toBe(`Copied without My arm, which is only in this browser. ${long}`);
    expect(about(link(8001), false)).toBe(`The browser won’t copy the link, so copy it by hand. ${long}`);
  });

  it('asks to copy it by hand', () => {
    expect(about(link(300), false)).toBe('The browser won’t copy the link, so copy it by hand.');
    expect(about(link(300, 'My arm'), false)).toBe('The browser won’t copy the link, so copy it by hand. It comes without My arm, which is only in this browser.');
  });
});
