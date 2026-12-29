import { expect, it } from 'vitest';
import { layout } from '@/core/site/layout';
import { isEnd, isStart, takesOut } from '@/core/site/run/counts/ends';
import { docked } from '../../../../support/site/docked';
import { item, site } from '../../../../support/site/made';

const things = [item('infeed-1', -4), item('belt-1', -2), item('outfeed-1', 2), item('bench-1', 0, 3), item('pallet-1', 3, 3, 0, { load: 'none' }), item('pallet-2', 5, 3, 0, { load: 'carton' })];
const [dock, truck] = docked({ x: 12, y: 0, yaw: 0 });
const ids = (all: typeof things, is: (id: string, on: ReturnType<typeof layout>) => boolean) => { const on = layout(site(...all)); return all.map((i) => i.id).filter((id) => is(id, on)); };

it('knows where goods come in and where they leave', () => {
  expect(ids(things, (id, on) => isStart(on.items.get(id)))).toEqual(['infeed-1']);
  expect(ids(things, (id, on) => isEnd(on, id))).toEqual(['outfeed-1']);
});

it('counts a pallet that is filled as a way out only where a truck takes it away', () => {
  for (const [all, out] of [[things, []], [[...things, truck], []], [[...things, dock], []], [[...things, dock, truck], ['pallet-1']]] as const) {
    expect(ids([...all], (id, on) => takesOut(on, id))).toEqual(out);
    expect(ids([...all], (id, on) => isEnd(on, id))).toEqual(['outfeed-1', ...out]);
  }
});
