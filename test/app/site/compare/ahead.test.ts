/** What rules an arm out before it is loaded: nothing here needs the robots themselves. */
import { expect, it } from 'vitest';
import { ruledOut } from '@/app/site/compare/ahead';
import { jobOn } from '@/app/site/trial/spot';
import { layout } from '@/core/site/layout';
import type { EffectorKind } from '@/core/robot/schema/types';
import type { Item, Site } from '@/core/site/types';
import { away, feed } from '../../../support/site/arms';
import { site } from '../../../support/site/made';

const stage = (...items: Item[]): Site => ({ ...site(...items), robots: [{ key: 'main', entry: 'cad:x', at: { x: 0, y: -3, yaw: 0 }, set: { from: 'belt-1', to: 'belt-2' } }] });
const why = (its: Site, arm: string, tool: EffectorKind = 'parallel') => ruledOut(layout(its), arm, tool, jobOn(its, 'main'));
const NEAR = stage(...feed(8), ...away(2, 0.6, 0.5)), CARTONS = stage(...feed(8).map((i) => (i.kind === 'infeed' ? { ...i, set: { ...i.set, what: 'carton' } } : i)), ...away(2, 0.6, 0.5));

it('is a thing that is too heavy, or that its tool can’t hold', () => {
  expect([why(NEAR, 'armor-ur10e'), why(CARTONS, 'armor-kuka-kr16', 'vacuum_pad')]).toEqual(['', '']);
  expect(why(CARTONS, 'armor-ur5e', 'vacuum_pad')).toBe('A carton is too heavy for it');
  expect(why(NEAR, 'armor-kuka-kr3')).toBe('Its tool can’t hold a metal block');
  // The blocks are of aluminium.
  expect([why(NEAR, 'armor-ur10e', 'magnet'), why(CARTONS, 'armor-kuka-kr16', 'magnet')]).toEqual(['Its tool can’t hold a metal block', 'Its tool can’t hold a carton']);
});

it('is that it gets to one thing, but not to the other from the same place', () => {
  const far = (x: number) => stage(...feed(8), ...away(2, x, 0.5));
  expect([1.8, 6].map((x) => why(far(x), 'armor-ur10e'))).toEqual(['', 'Can’t reach Belt and Belt 2 from one place']);
  // One that is twice as long does.
  expect([2.6, 6].map((x) => why(far(x), 'armor-kawasaki-bx300l'))).toEqual(['', 'Can’t reach Belt and Belt 2 from one place']);
});
