/** Which settings of a thing show, and what comes with changing one. */
import { expect, it, vi } from 'vitest';
import type { Field } from '@/core/site/kind';
import type { Settings } from '@/core/site/types';
import type { Desk } from '@/ui/site/desk';
import type { Pointing } from '@/ui/site/picked/choosing';
import { subject } from '@/ui/site/picked/fields/row';
import { fieldRows } from '@/ui/site/picked/fields/rows';
import { pickedOn } from '@/ui/site/picked/picked';
import { puller } from '@/ui/site/picked/pull';
import { type Element, stubPage } from '../../../../support/page/elements';
import { deskOf, thing } from '../../../../support/site/desk';
import { item } from '../../../../support/site/made';

stubPage();
vi.stubGlobal('addEventListener', () => {});

const plain = vi.hoisted(() => async () => {
  const { rowOf } = await import('@/ui/site/picked/fields/row'), row = (f: Field) => ({ el: rowOf(f), update() {} });
  return { choiceRow: row, switchRow: row, numberRow: row, lookRow: row };
});
vi.mock('@/ui/site/picked/fields/choice', plain);
vi.mock('@/ui/site/picked/fields/number', plain);
vi.mock('@/ui/site/picked/fields/look', plain);

function open(set: Settings, id = 'passer-1') {
  const all = deskOf([item('bench-1', 2, 1), item(id, 0, 0, 0, set)]), see = vi.fn(), desk = { ...all, see } as unknown as Desk & Pointing, pull = puller(all, () => {}), rows = fieldRows(desk, pull), el = rows.el as unknown as Element;
  all.site.pick(id);
  return {
    see, one: () => thing(all.store.state.site, id),
    set: (key: string, v: string) => subject(desk, pull, id, key).set(v),
    shown() {
      rows.update(pickedOn(all));
      return [...el.all('site-row'), ...el.all('site-hint')].map((r) => r.textContent);
    },
  };
}

it('shows only what is of use to it as it is set, and says how corners are moved where there are some', () => {
  expect(open({ walks: 'about' }).shown()).toEqual(['Walks', 'Looks at things for', 'Pace', 'Looks']);
  expect(open({ walks: 'round' }).shown()).toEqual(['Walks', 'Stops at corners for', 'Pace', 'Looks', 'Drag a dot to move a corner, a faint dot to add one.']);
});

it('tells what goods are like where they come from there, but not where they are only named', () => {
  expect([open({}, 'infeed-1'), open({ sends: 'tote' }, 'split-1')].map((it) => it.shown().slice(0, 2))).toEqual([[expect.stringMatching(/^What comes/), expect.stringMatching(/^What it is0\.5 × 0\.4 × 0\.3 m, 6 kg/)], [expect.stringMatching(/^Sends aside/), expect.not.stringMatching(/^What it is/)]]);
});

it('shows a round on the stage once it is laid out, and only then', () => {
  const it = open({ walks: 'about' });
  it.set('walks', 'round');
  expect([it.see.mock.calls, it.one().path!.length > 1, it.one().at]).toEqual([[['passer-1']], true, { x: 0, y: 0, yaw: 0 }]);
  it.set('walks', 'back');
  it.set('walks', 'about');
  expect(it.see).toHaveBeenCalledTimes(1);
});
