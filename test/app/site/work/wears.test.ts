/** The tool that a robot will go over parts with, before it has come. */
import { expect, it } from 'vitest';
import { wear } from '@/app/robots/tools/fitted';
import { wearsBy } from '@/app/site/work/wears';
import type { LibraryEntry } from '@/app/state/types';
import { toolProduct } from '@/core/robot/effectors/products';
import type { RobotSpec } from '@/core/robot/schema/types';

/** As wide as the real one, on whatever arm. */
const wide = 1.57 * toolProduct('sander')!.size;
const entry = (more: Partial<LibraryEntry>) => more as LibraryEntry, build = (tool: 'sander' | null) => ({ base: 'x', arm: 'armor-kawasaki-rs025n', tool, at: { x: 0, y: 0, yaw: 0 }, load: 1 });

it('is the one its place has, else what arms like it wear, that of its parts, or of its own drawing', () => {
  const arm = entry({ catalogId: 'armor-kawasaki-rs025n' });
  expect(wearsBy(arm, { tool: 'sander' })).toEqual({ does: 'sand', wide });
  wear('armor-kawasaki-rs025n', 'scanner');
  expect([wearsBy(arm)?.does, wearsBy(arm, { on: 'holder-1' })?.does, wearsBy(arm, { tool: 'sander' })?.does, wearsBy(arm, { tool: 'none' })]).toEqual(['scan', 'scan', 'sand', null]);
  wear('armor-kawasaki-rs025n', null);
  expect(wearsBy(entry({ build: build('sander') }))).toEqual({ does: 'sand', wide });
  expect(wearsBy(entry({ spec: { effector: 'spray_gun' } as RobotSpec }))?.does).toBe('paint');
});

it('is none for one that holds things, wears nothing, or isn’t in the library', () => {
  const sander = { tool: 'sander' }, none = [wearsBy(entry({ catalogId: 'armor-kawasaki-rs025n' }), { tool: 'parallel' }), wearsBy(entry({ catalogId: 'x' }), sander), wearsBy(entry({ build: build(null) }), sander), wearsBy(undefined, sander)];
  expect(none).toEqual([null, null, null, null]);
});
