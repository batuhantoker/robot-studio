/** Which arms there are to try, what they hold things with, and what they are to do. */
import { describe, expect, it } from 'vitest';
import type { Catalog } from '@/app/library/catalog';
import { armsIn, boughtFor, doesOf, toolOf } from '@/app/site/compare/arms';
import type { LibraryEntry } from '@/app/state/types';
import { toolProduct } from '@/core/robot/effectors/products';
import { layout } from '@/core/site/layout';
import { pack, robots } from '../../../support/pack';
import { away, feed } from '../../../support/site/arms';
import { item, site } from '../../../support/site/made';

it.skipIf(!pack)('are those that take a tool, by name', () => {
  const arms = armsIn({ robots } as Catalog), names = arms.map((a) => a.title);
  expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  expect(arms.find((a) => a.id === 'armor-ur10e')).toMatchObject({ title: 'Universal Robots UR10e', payload: 12.5 });
  expect(arms.some((a) => a.id === 'armor-husky' || a.id === 'armor-spot')).toBe(false);
});

describe('they get the tool of the robot whose job it is', () => {
  it('whatever kind of robot that is', () => {
    const built = { id: 'mine:1', build: { base: 'armor-husky', arm: 'armor-ur5e', tool: 'vacuum_pad' } } as unknown as LibraryEntry;
    expect(['cad:armor-ur10e', 'build=husky.ur5e.vacuum_pad', 'mine:1'].map((entry) => toolOf(entry, { from: 'belt-1', tool: 'suction' }, [built]))).toEqual(['suction', 'vacuum_pad', 'vacuum_pad']);
  });

  it('or one that holds things, where it has none that does', () => {
    expect(['', 'none', 'torch', 'hammer'].map((tool) => toolOf('cad:armor-ur10e', { tool }))).toEqual(Array(4).fill('parallel'));
    expect(['cad:armor-ur10e', 'mine:2'].map((entry) => toolOf(entry))).toEqual(['parallel', 'parallel']);
  });
});

describe('one that goes all over a part', () => {
  it('keeps the tool that does so, and else gets a sander', () => {
    const on = { on: 'holder-1' };
    expect(['spray_gun', 'sander', 'parallel', ''].map((tool) => toolOf('cad:x', { ...on, tool }))).toEqual(['spray_gun', 'sander', 'sander', 'sander']);
    // With both jobs set, its tool says which one it does.
    expect(['spray_gun', 'magnet', ''].map((tool) => toolOf('cad:x', { ...on, from: 'belt-1', tool }))).toEqual(['spray_gun', 'magnet', 'parallel']);
  });
});

it('are counted with a gripper that suits them, and with one and the same sander', () => {
  const [small, big] = ['ur5e', 'armor-abb-irb6640'].map((arm) => ['parallel', 'sander'].map((kind) => boughtFor(arm, kind as 'sander')));
  expect([small[1], big[0].size / small[0].size > 3]).toEqual([{ kind: 'sander', label: 'Orbital sander', size: toolProduct('sander')!.size }, true]);
  expect(big[1]).toEqual(small[1]);
});

it('says what the job is with the names of the stage', () => {
  const there = layout(site(...feed(8), ...away(2, 0.6, 0.5), item('holder-1', 4, 4)));
  expect([doesOf(there, { from: 'belt-1', to: 'belt-2' }), doesOf(there, { to: 'belt-2' }), doesOf(there)]).toEqual(['from Belt to Belt 2', 'to Belt 2', '']);
  expect(doesOf(there, { on: 'holder-1' }, 'sander')).toBe('sanding the part on Part holder');
});
