import { expect, it } from 'vitest';
import { flat } from '@/core/site/frames';
import { layout } from '@/core/site/layout';
import { putAt } from '@/ui/site/picked/edits';
import { thing } from '../../../support/site/desk';
import { item, site } from '../../../support/site/made';

it('takes along what stands in the walls of a hall that is put elsewhere, and nothing else', () => {
  const all = layout(site(item('hall-1', 0, 0, 0, { length: 14, width: 9 }), item('gate-1', 7, 1, 0, { stands: 'wall' }), item('bench-1', 1, 1))), next = putAt(all, 'hall-1', flat(10, 5));
  expect(['hall-1', 'gate-1', 'bench-1'].map((id) => { const { x, y } = thing(next, id).at; return [x, y]; })).toEqual([[10, 5], [17, 6], [1, 1]]);
});
