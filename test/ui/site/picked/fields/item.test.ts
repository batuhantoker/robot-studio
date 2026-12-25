import { expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import type { Kind } from '@/core/site/kind';
import { choices } from '@/ui/site/picked/fields/item';
import { item, site } from '../../../../support/site/made';

const belts = { takes: (kind: Kind) => kind.group === 'belts' };

it('offers what fits by its name, in the order people count, without itself, and none at the end', () => {
  const things = ['belt-10', 'belt-9', 'bench-1', 'infeed-1', 'belt-1'].map((id, i) => item(id, 0, i * 3)), stage = layout(site(...things, { ...item('belt-2', 0, 20), name: 'Main line' }));
  expect(choices(stage, belts, 'belt-9')).toEqual([['belt-1', 'Belt'], ['belt-10', 'Belt 10'], ['belt-2', 'Main line'], ['infeed-1', 'Parts in'], ['', 'Nothing yet']]);
});

it('offers none where nothing fits', () => {
  expect(choices(layout(site(item('bench-1'))), belts, 'bench-1')).toEqual([['', 'Nothing yet']]);
});
