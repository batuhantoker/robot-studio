import { expect, it } from 'vitest';
import { sharesOf } from '@/ui/site/run/row';
import { pieces } from '@/ui/site/run/sentence';

const called = (id: string) => `<${id}>`;

it('keeps the mark after a name with the name, so that no line begins with it', () => {
  expect(pieces(['Parts wait in front of ', { thing: 'merge-1' }, '.'], called)).toEqual([{ text: 'Parts wait in front of ' }, { text: '<merge-1>', thing: 'merge-1', mark: '.' }]);
  expect(pieces([{ thing: 'a' }, ', ', { thing: 'b' }, ' and ', { thing: 'c' }, ' set the pace.'], called)).toEqual([
    { text: '<a>', thing: 'a', mark: ',' }, { text: ' ' }, { text: '<b>', thing: 'b', mark: '' }, { text: ' and ' }, { text: '<c>', thing: 'c', mark: '' }, { text: ' set the pace.' },
  ]);
});

it('tells a thing that is there from the name of one to add', () => {
  expect(pieces(['Put ', { name: 'Parts out' }, ' next to ', { thing: 'mill-1' }, '.'], called).map(({ thing }) => thing)).toEqual([undefined, '', undefined, 'mill-1']);
});

it('says in words what a bar shows', () => {
  const none = { parts: 0, works: 0, waits: 0, blocked: 0, off: 0, left: 0, every: null, gaps: 0, last: 0, long: 0 };
  expect(sharesOf({ ...none, works: 0.641, waits: 0.22, blocked: 0.139 })).toBe('Working 64%, waiting 22%, held up 14%');
  expect(sharesOf({ ...none, waits: 0.998, works: 0.002 })).toBe('Waiting 100%');
  expect(sharesOf(none)).toBe('');
});
