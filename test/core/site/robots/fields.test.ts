/** What a robot can be set to do on the stage. */
import { expect, it } from 'vitest';
import type { Kind } from '@/core/site/kind';
import { GROUPS } from '@/core/site/kinds';
import { PLACE, hasJob } from '@/core/site/robots/fields';
import type { Settings } from '@/core/site/types';

const taken = (takes?: (kind: Kind) => boolean): string[] => GROUPS.flatMap((g) => g.kinds).filter((k) => takes!(k)).map((k) => k.id).sort();
const jobs = (...sets: (Settings | undefined)[]): boolean[] => sets.map((set) => hasJob(set));

it('has a job once it takes, loads or puts something, however high it stands', () => {
  expect(jobs(undefined, {}, { stand: 0.4 }, { from: '', at: '', to: '' })).toEqual([false, false, false, false]);
  expect(jobs({ from: 'belt-1' }, { at: 'mill-1' }, { to: 'pallet-1', stand: 0 })).toEqual([true, true, true]);
});

it('takes things from where it can hold them upright, and loads the machines that need that', () => {
  const { from, at, to } = PLACE.fields;
  expect(taken(at.takes)).toEqual(['mill', 'press']);
  expect(taken(from.takes)).toEqual(taken(to.takes));
  expect(taken(from.takes)).toEqual(expect.arrayContaining(['bench', 'belt', 'mill', 'pallet', 'press', 'rack', 'shelf', 'trolley']));
  for (const id of ['lathe', 'fence', 'hall', 'operator']) expect(taken(from.takes)).not.toContain(id);
});
