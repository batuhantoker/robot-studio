/** What a robot can be set to do on the stage. */
import { expect, it } from 'vitest';
import type { Kind } from '@/core/site/kind';
import { GROUPS } from '@/core/site/kinds';
import { PLACE, hasJob } from '@/core/site/robots/fields';
import type { Settings } from '@/core/site/types';

const taken = (takes?: (kind: Kind) => boolean): string[] => GROUPS.flatMap((g) => g.kinds).filter((k) => takes!(k)).map((k) => k.id).sort();
const jobs = (...sets: (Settings | undefined)[]): boolean[] => sets.map((set) => hasJob(set));

it('has a job once it takes, loads, puts or works on something, however high it stands', () => {
  expect(jobs(undefined, {}, { stand: 0.4 }, { from: '', at: '', to: '' })).toEqual([false, false, false, false]);
  expect(jobs({ from: 'belt-1' }, { at: 'mill-1' }, { to: 'pallet-1', stand: 0 }, { on: 'holder-1' })).toEqual([true, true, true, true]);
});

it('takes things from where it can hold them upright, and loads the machines that need that', () => {
  const { from, at, to } = PLACE.fields;
  expect(taken(at.takes)).toEqual(['mill', 'press']);
  // Panels only go onto cars.
  expect(taken(from.takes)).toEqual([...taken(to.takes), 'hangers'].sort());
  expect(taken(from.takes)).toEqual(expect.arrayContaining(['bench', 'belt', 'mill', 'pallet', 'press', 'rack', 'shelf', 'trolley']));
  for (const id of ['lathe', 'fence', 'hall', 'operator']) expect(taken(from.takes)).not.toContain(id);
});

it('works on what shows it a surface and where cars stop, which it can’t take from, load or put things on', () => {
  const { from, at, to, on } = PLACE.fields;
  expect(taken(on.takes)).toEqual(['carline', 'holder']);
  expect([from, at, to].flatMap((field) => taken(field.takes))).not.toContain('holder');
});
