/** Choosing what a line builds, and another size and name for it. */
import { beforeEach, expect, it, vi } from 'vitest';
import type { ChoiceField } from '@/core/site/kind';
import { kindOf } from '@/core/site/kinds';
import { productOf, products } from '@/core/site/products/all';
import { idOf } from '@/core/site/products/own/id';
import { sizeOf } from '@/core/site/products/own/make';
import type { Desk } from '@/ui/site/desk';
import type { Pointing } from '@/ui/site/picked/choosing';
import { productRow } from '@/ui/site/picked/fields/product';
import { subject } from '@/ui/site/picked/fields/row';
import { puller } from '@/ui/site/picked/pull';
import { type Element, stubPage } from '../../../../support/page/elements';
import { deskOf, thing } from '../../../../support/site/desk';
import { chain } from '../../../../support/site/made';

stubPage();
vi.useFakeTimers();
vi.stubGlobal('window', globalThis);
vi.stubGlobal('addEventListener', () => {});
vi.stubGlobal('requestAnimationFrame', (fn: () => void) => { fn(); return 0; });
vi.stubGlobal('cancelAnimationFrame', () => {});

/** What is ready-made, by its label. */
const THERE = products().map((p) => p.label);

type Input = Element & { value: string; 'aria-label'?: string; title: string };
const each = (el: Element, tag: string): Input[] => [...(el.tag === tag ? [el as Input] : []), ...el.children.flatMap((c) => each(c, tag))];

function open() {
  const all = deskOf(chain({ x: 0, y: 0, yaw: 0 }, ['linestart-1'], ['station-1', { first: 'welded' }], ['lineend-1'])), { site, store } = all, desk = { ...all, see: vi.fn() } as unknown as Desk & Pointing;
  const shows = () => { const { it: { set } } = site.plant.layout.items.get('station-1')!; row.update(set.product, set); };
  const row = productRow(kindOf('station')!.fields.product as ChoiceField, subject(desk, puller(all, shows), 'station-1', 'product')), el = row.el as unknown as Element;
  const [list] = each(el, 'select'), [long, wide, high, name] = each(el, 'input');
  Object.assign(list, { selectedOptions: [] });
  shows();
  const now = () => String(thing(store.state.site, 'station-1').set.product ?? 'car');
  return {
    site, store, list, long, wide, high, name, now, shows, labels: () => list.children.map((o) => o.textContent),
    type(input: Input, text: string) { input.value = text; input.does('input'); input.does('keydown', { key: 'Enter' }); shows(); },
  };
}
let it_: ReturnType<typeof open>;
beforeEach(() => void (it_ = open()));

it('offers what is ready-made, and says how large that is and what it is called', () => {
  const { labels, long, wide, high, name } = it_;
  expect([labels(), [long, wide, high, name].map((i) => i.value)]).toEqual([THERE, ['4.0', '1.8', '1.3', 'Car']]);
  expect([long, wide, high].map((i) => (i as unknown as { parentElement: Element }).parentElement.title)).toEqual(['Length: 3.05 to 5.9 m', 'Width: 1.3 to 2.4 m', 'Height: 1 to 1.95 m']);
});

it('makes one of the stage’s own with another size, all along the line, in one step', () => {
  const { type, long, name, store, site, now, labels } = it_;
  type(long, '4,5');
  const plain = now();
  expect([sizeOf(productOf(plain)), store.state.site.items.map((i) => i.set.product), labels()]).toEqual([[4.5, 1.8, 1.3], [plain, plain, plain], [...THERE, 'Car, 4.5 × 1.8 × 1.3 m']]);
  type(name, 'SUV');
  expect([store.state.site.products, labels()]).toEqual([{ [idOf({ like: 'car', name: 'SUV', size: [4.5, 1.8, 1.3] })]: { like: 'car', name: 'SUV', size: [4.5, 1.8, 1.3] } }, [...THERE, 'SUV']]);
  site.undo();
  site.undo();
  expect([now(), 'products' in store.state.site]).toEqual(['car', false]);
});

it('steps with the arrow keys, which is one step to undo, and stays within what can be had', () => {
  const { high, long, type, site, store, now, shows } = it_, press = (n: number, key = 'ArrowUp') => { for (let i = 0; i < n; i++) high.does('keydown', { key }); };
  press(3);
  expect([high.value, sizeOf(productOf(now()))]).toEqual(['1.45', [4, 1.8, 1.45]]);
  press(40);
  vi.advanceTimersByTime(1000);
  shows();
  expect([high.value, Object.keys(store.state.site.products!)]).toEqual(['1.95', [now()]]);
  site.undo();
  expect(now()).toBe('car');
  // From where somebody typed it to the next whole step.
  type(long, '4.42');
  long.does('keydown', { key: 'ArrowUp' });
  expect(long.value).toBe('4.45');
});

it('goes back to the ready-made one with its name and size', () => {
  const { type, long, name, now, store } = it_;
  type(name, 'Taxi');
  type(long, '4.4');
  type(name, '');
  type(long, '4');
  expect([now(), 'products' in store.state.site]).toEqual(['car', false]);
});
