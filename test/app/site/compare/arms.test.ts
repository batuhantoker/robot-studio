/** Which arms there are to try, what they hold things with, and what they are to do. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { armsIn, doesOf, toolOf } from '@/app/site/compare/arms';
import type { LibraryEntry } from '@/app/state/types';
import { layout } from '@/core/site/layout';
import { pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

it.skipIf(!pack)('are those that take a tool, by name', () => {
  const arms = armsIn({ robots } as Catalog), names = arms.map((a) => a.title);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  expect(arms.find((a) => a.id === 'armor-ur10e')).toMatchObject({ title: 'Universal Robots UR10e', payload: 12.5 });
  expect(arms.some((a) => a.id === 'armor-husky' || a.id === 'armor-spot')).toBe(false);
});

describe('they get the tool of the robot whose job it is', () => {
  it('whatever kind of robot that is', () => {
    const built = { id: 'mine:1', build: { base: 'armor-husky', arm: 'armor-ur5e', tool: 'vacuum_pad' } } as unknown as LibraryEntry;
    expect(['cad:armor-ur10e&tool=suction', 'build=husky.ur5e.vacuum_pad', 'mine:1'].map((entry) => toolOf(entry, [built]))).toEqual(['suction', 'vacuum_pad', 'vacuum_pad']);
  });

  it('or one that holds things, where it has none that does', () => {
    expect(['cad:armor-ur10e', 'cad:armor-ur10e&tool=welder', 'cad:armor-ur10e&tool=hammer', 'mine:2'].map((entry) => toolOf(entry))).toEqual(['parallel', 'parallel', 'parallel', 'parallel']);
  });
});

it('says what the job is with the names of the stage', () => {
  const there = layout(site(...feed(8), ...away(2, 0.6, 0.5)));
  expect([doesOf(there, { from: 'belt-1', to: 'belt-2' }), doesOf(there, { to: 'belt-2' }), doesOf(there)]).toEqual(['from Belt to Belt 2', 'to Belt 2', '']);
});
