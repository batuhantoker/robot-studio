/** Choosing what a thing brings or holds, and another size, weight, name and color for it. */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChoiceField } from '@/core/site/kind';
import { kindOf } from '@/core/site/kinds';
import { looseOf } from '@/core/site/loose/all';
import { COLORS } from '@/core/site/loose/ready';
import type { Item } from '@/core/site/types';
import type { Desk } from '@/ui/site/desk';
import type { Pointing } from '@/ui/site/picked/choosing';
import { goodsRow, offered } from '@/ui/site/picked/fields/goods';
import { subject } from '@/ui/site/picked/fields/row';
import { puller } from '@/ui/site/picked/pull';
import { type Element, stubPage } from '../../../../support/page/elements';
import { deskOf, thing } from '../../../../support/site/desk';
import { item, ownGood } from '../../../../support/site/made';

stubPage();
vi.useFakeTimers();
vi.stubGlobal('window', globalThis);
vi.stubGlobal('addEventListener', () => {});
vi.stubGlobal('requestAnimationFrame', (fn: () => void) => { fn(); return 0; });
vi.stubGlobal('cancelAnimationFrame', () => {});

type Input = Element & { value: string };
const each = (el: Element, tag: string): Input[] => [...(el.tag === tag ? [el as Input] : []), ...el.children.flatMap((c) => each(c, tag))];
const isSeen = (el: Element | null): boolean => !el || (!el.hidden && isSeen(el.parentElement));
const field = (kind: string, key: string) => kindOf(kind)!.fields[key] as ChoiceField;

function open(it_: Item, key: string, isMeant = false) {
  const all = deskOf([it_, item('split-1', 20, 0, 0, { sends: 'tote' })]), { site, store } = all, desk = { ...all, see: vi.fn() } as unknown as Desk & Pointing;
  const shows = () => { const { it: { set } } = site.plant.layout.items.get(it_.id)!; row.update(set[key], set); };
  const row = goodsRow(key, field(it_.kind, key), subject(desk, puller(all, shows), it_.id, key), isMeant), el = row.el as unknown as Element;
  const [list] = each(el, 'select'), [long, wide, high, weight, name, color] = each(el, 'input'), [fold, usual] = each(el, 'button');
  shows();
  return {
    site, store, el, list, long, wide, high, weight, name, color, fold, usual, shows,
    /** What it is now, as the stage has it. */
    its: () => { const { goods = {} } = store.state.site; return goods[String(thing(store.state.site, it_.id).set[key])]; },
    labels: () => list.children.map((o) => o.textContent),
    type(input: Input, text: string) { input.value = text; input.does('input'); input.does('keydown', { key: 'Enter' }); shows(); },
    picks(text: string) { color.value = text; color.does('input'); vi.advanceTimersByTime(1000); shows(); },
  };
}
const unfold = (it_: ReturnType<typeof open>) => { if (!isSeen(it_.long)) it_.fold.click(); return it_; };

describe('what comes on a conveyor', () => {
  let it_: ReturnType<typeof open>;
  beforeEach(() => void (it_ = open(item('infeed-1', 0, 0, 0, { what: 'tote' }), 'what')));

  it('says in one line how large and heavy it is, and the rest once that is unfolded, for all things alike', () => {
    const { fold, long, wide, high, weight, name, color, usual } = it_;
    expect([fold.textContent, isSeen(long), isSeen(name)]).toEqual(['0.6 × 0.4 × 0.22 m, 6 kg', false, false]);
    fold.click();
    expect([[long, wide, high, weight, name, color].map((i) => [i.value, isSeen(i)]), isSeen(usual)]).toEqual([[['0.60', true], ['0.40', true], ['0.22', true], ['6', true], ['Tote', true], [COLORS.tote, true]], false]);
    const other = open(item('pallet-1', 0, 0, 0, { load: 'carton' }), 'load');
    expect(isSeen(other.long)).toBe(true);
    other.fold.click();
    expect(isSeen(other.long)).toBe(false);
  });

  it('becomes one of the stage’s own with another size, which weighs as much more', () => {
    const { type, long, its, labels, fold, site, store } = unfold(it_);
    type(long, '0,3');
    expect([its(), fold.textContent, labels()]).toEqual([{ like: 'tote', size: [0.3, 0.4, 0.22] }, '0.3 × 0.4 × 0.22 m, 3 kg', ['Carton', 'Small box', 'Tote', 'Metal block', 'Round bar', 'Parcel', 'Tote, 0.3 × 0.4 × 0.22 m, 3 kg']]);
    // The split still sends the others aside.
    expect(thing(store.state.site, 'split-1').set.sends).toBe('tote');
    site.undo();
    expect([its(), 'goods' in store.state.site]).toEqual([undefined, false]);
  });

  it('takes a weight, a name and a color, each in one step, and goes back to what it was', () => {
    const { type, picks, weight, name, usual, its, labels, site, store, shows } = unfold(it_);
    type(weight, '12.5');
    type(name, 'Fruit crate');
    picks('#d9822b');
    expect([its(), labels().at(-1), isSeen(usual), Object.keys(store.state.site.goods!).length]).toEqual([{ like: 'tote', name: 'Fruit crate', mass: 12.5, color: '#d9822b' }, 'Fruit crate', true, 1]);
    usual.click();
    shows();
    expect([its()!.color, isSeen(usual)]).toEqual([undefined, false]);
    for (let i = 0; i < 4; i++) site.undo();
    expect('goods' in store.state.site).toBe(false);
    type(name, 'Bin');
    type(name, '');
    expect([its(), thing(store.state.site, 'infeed-1').set.what]).toEqual([undefined, 'tote']);
  });

  it('follows the arrow keys: by centimetres, and by a tenth of the first digit of its weight', () => {
    const { high, weight, its } = unfold(it_), press = (input: Input, key: string, n = 1, shiftKey = false) => { for (let i = 0; i < n; i++) input.does('keydown', { key, shiftKey }); vi.advanceTimersByTime(1000); it_.shows(); };
    press(high, 'ArrowUp', 3);
    expect([high.value, its()!.size]).toEqual(['0.25', [0.6, 0.4, 0.25]]);
    press(high, 'ArrowUp', 1, true);
    expect(high.value).toBe('0.30');
    const after = (from: string, key: string) => { it_.type(weight, from); press(weight, key); return weight.value; };
    expect([after('6', 'ArrowUp'), after('20', 'ArrowUp'), after('10', 'ArrowDown'), after('0.25', 'ArrowDown'), after('50', 'ArrowUp'), after('0.01', 'ArrowDown')]).toEqual(['6.1', '21', '9', '0.24', '50', '0.01']);
  });
});

it('asks of round goods only how far it is across and how high they are', () => {
  const { long, wide, high, fold, type, its } = unfold(open(item('pallet-1', 0, 0, 0, { load: ownGood({ like: 'bar', name: 'Can', size: [0.08, 0.08, 0.12] }) }), 'load'));
  expect([fold.textContent, isSeen(long), isSeen(wide), isSeen(high)]).toEqual(['⌀ 0.08 × 0.12 m, 4.7 kg', true, false, true]);
  expect([long, high].map((i) => i.parentElement!.title)).toEqual(['Across: 0.03 to 0.4 m', 'Height: 0.02 to 0.3 m']);
  type(long, '0.1');
  expect(its()!.size).toEqual([0.1, 0.1, 0.12]);
});

it('says nothing about what isn’t a good, or is only named there', () => {
  const none = open(item('pallet-1', 0, 0, 0, { load: 'none' }), 'load'), split = open(item('split-2', 0, 0, 0, { sends: 'tote' }), 'sends', true);
  expect([none, split].map(({ fold, long, list }) => [isSeen(fold), isSeen(long), isSeen(list)])).toEqual([[false, false, true], [false, false, true]]);
});

describe('what can be chosen', () => {
  const goods = Object.fromEntries([{ like: 'tote', name: 'Crate' }, { like: 'tote', size: [0.3, 0.2, 0.1] }, { like: 'tote', name: 'Crate', mass: 9 }, { like: 'tote', name: 'Crate', mass: 9, color: '#ffffff' }, { like: 'bar', name: 'Can' }].map((data) => {
    const id = ownGood(data as Parameters<typeof ownGood>[0]); return [id, data];
  })) as never;
  const names = (kind: string, key: string) => offered(field(kind, key), { goods } as never).map(([, label]) => label);

  it('are the stage’s own as well, called as the others there, and told apart where two have the same name', () => {
    expect(names('pallet', 'load')).toEqual(['Cartons', 'Totes', 'Parcels', 'Crates', 'Totes, 0.3 × 0.2 × 0.1 m, 0.68 kg', 'Crates, 0.6 × 0.4 × 0.22 m, 9 kg', 'Crates, 0.6 × 0.4 × 0.22 m, 9 kg (2)', 'Cans', 'Nothing']);
    expect(names('split', 'sends').slice(-6)).toEqual(['Crate', 'Tote, 0.3 × 0.2 × 0.1 m, 0.68 kg', 'Crate, 0.6 × 0.4 × 0.22 m, 9 kg', 'Crate, 0.6 × 0.4 × 0.22 m, 9 kg (2)', 'Can', 'Turned down']);
  });

  it('are only those that suit the thing', () => expect(names('shelf', 'boxes')).not.toContain('Cans'));

  it('are called there as they are where they have been chosen', () => {
    const [crate] = Object.keys(goods), { options } = field('pallet', 'load').of!({ load: crate });
    expect([options.at(-1), looseOf(crate)!.label]).toEqual([[crate, 'Crates'], 'Crate']);
  });
});
