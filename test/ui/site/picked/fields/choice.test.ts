/** What there is to choose from on a thing of a line: that hangs on what is built. */
import { expect, it, vi } from 'vitest';
import type { ChoiceField } from '@/core/site/kind';
import { kindOf, made } from '@/core/site/kinds';
import { productOf } from '@/core/site/products/all';
import { choiceRow } from '@/ui/site/picked/fields/choice';
import type { Subject } from '@/ui/site/picked/fields/row';
import { Element, stubPage } from '../../../../support/page/elements';

stubPage();

const find = (el: Element, tag: string): Element | undefined => (el.tag === tag ? el : el.children.map((c) => find(c, tag)).find(Boolean));

it('is offered anew once something else is built', () => {
  const station = kindOf('station')!, row = choiceRow(station.fields.first as ChoiceField, { set: vi.fn() } as unknown as Subject), list = Object.assign(find(row.el as unknown as Element, 'select')!, { selectedOptions: [] });
  const shown = (set = {}) => { const { set: all } = made(station, { set }); row.update(all.first, all); return list.children.map((o) => o.textContent); };
  const cars = shown(), [first] = list.children;
  expect(cars).toEqual(['None', ...productOf('car').states.map(([, label]) => label)]);
  shown({ first: 'welded' });
  // The same ones stay, or a list that is open would shut.
  expect(list.children[0]).toBe(first);
  expect(shown({ product: 'cabinet' })).toEqual(['None', ...productOf('cabinet').states.map(([, label]) => label)]);
  expect(shown()).toEqual(cars);
});
