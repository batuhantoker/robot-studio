import { expect, it } from 'vitest';
import { bindSiteClipboard, understood, written } from '@/app/site/edit/clipboard';
import type { OwnData } from '@/core/site/products/own/data';
import { idOf } from '@/core/site/products/own/id';
import { handsOn, px } from '../../../support/site/hands-on';
import { item } from '../../../support/site/made';

function stage() {
  const all = handsOn([item('bench-1', 2, 0), item('bench-2', -3, 0)]), board = { text: '' };
  bindSiteClipboard(all.studio, all.editing);
  const clipboardData = { setData: (_: string, text: string) => void (board.text = text), getData: () => board.text };
  return { ...all, board, does: (type: 'copy' | 'paste') => !all.page.dispatchEvent(all.event(type, { clipboardData })) };
}

it('puts a copy where the pointer is, as one step, and picks it', () => {
  const { store, site, editing, board, does } = stage();
  expect([does('copy'), board.text]).toEqual([false, '']);
  site.pick('bench-1');
  expect(does('copy')).toBe(true);
  editing.point(...px(0, 3), null);
  expect(does('paste')).toBe(true);
  const { items } = store.state.site;
  expect([items.length, items[2].kind, store.state.picked]).toEqual([3, 'bench', [items[2].id]]);
  expect(items[2].at.y).toBeCloseTo(3, 1);
  site.undo();
  expect(store.state.site.items).toHaveLength(2);
});

it('takes along what only that stage builds', () => {
  const suv = { like: 'car', name: 'SUV', size: [4.5, 1.95, 1.65] } satisfies OwnData, id = idOf(suv), { store, site, board, does } = stage(), was = store.state.site;
  board.text = written([item('station-1', 0, 0, 0, { product: id }), item('hangers-1', 0, 5)], { [id]: suv, [idOf({ like: 'car', name: 'Van' })]: { like: 'car', name: 'Van' } });
  expect(does('paste')).toBe(true);
  expect([store.state.site.products, store.state.site.items.slice(2).map((i) => i.set)]).toEqual([{ [id]: suv }, [{ product: id }, {}]]);
  site.undo();
  expect(store.state.site).toEqual(was);
});

it('leaves any other text, another mode and a stage that is full alone', () => {
  const { store, site, board, said, does } = stage(), items = store.state.site.items;
  for (const text of ['', 'hello', '{"a":1}', '{"robotics-studio/stage":7}', '{"robotics-studio/stage":[{"kind":"dragon"}]}']) {
    board.text = text;
    expect([understood(text).items, does('paste')]).toEqual([[], false]);
  }
  board.text = written(Array.from({ length: 199 }, (_, i) => ({ ...items[0], id: `bench-${i + 1}` })));
  expect(does('paste')).toBe(true);
  expect([store.state.site.items.length, said.length]).toEqual([2, 1]);
  site.pick('bench-1');
  store.set({ mode: 'pose' });
  expect(does('paste')).toBe(false);
});
