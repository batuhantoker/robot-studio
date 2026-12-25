import { describe, expect, it } from 'vitest';
import { turned } from '@/core/site/frames';
import { thing } from '../../../support/site/desk';
import { handsOn, px } from '../../../support/site/hands-on';
import { item } from '../../../support/site/made';

const bench = () => handsOn([item('bench-1', 2, 0), item('bench-2', -3, 0)]);

describe('what is dragged', () => {
  it('goes along with the pointer, and is one step to undo', () => {
    const { editing, store, site } = bench();
    editing.take(['bench-1'], ...px(2, 0), 0);
    expect(editing.now.doing).toMatchObject({ what: 'move', ids: ['bench-1'] });
    for (const y of [1, 2, 3]) editing.move(...px(2, y), true);
    expect([thing(store.state.site, 'bench-1').at.y, site.canUndo()]).toEqual([3, false]);
    editing.drop();
    expect([thing(store.state.site, 'bench-1').at.y, site.canUndo(), editing.now.doing]).toEqual([3, true, null]);
    site.undo();
    expect([thing(store.state.site, 'bench-1').at.y, site.canUndo()]).toEqual([0, false]);
  });

  it('is put back when it is called off, or another mode is entered', () => {
    const { editing, store, site } = bench();
    for (const end of [() => editing.cancel(), () => store.set({ mode: 'pose' })]) {
      editing.take(['bench-1'], ...px(2, 0), 0);
      editing.move(...px(2, 3), true);
      end();
      expect([thing(store.state.site, 'bench-1').at.y, site.canUndo(), editing.now.doing]).toEqual([0, false, null]);
    }
  });

  it('takes the view along at the edge of the picture', () => {
    const { editing, seen, store, frame } = bench();
    editing.take(['bench-1'], ...px(2, 0), 0);
    editing.move(...px(4, 0), true);
    frame();
    expect(seen.shifts).toEqual([]);
    editing.move(...px(4.9, 0), true);
    frame(0.1);
    expect(seen.shifts).toHaveLength(1);
    expect(seen.shifts[0][0]).toBeGreaterThan(0);
    expect(thing(store.state.site, 'bench-1').at.x).toBeCloseTo(4.9, 6);
  });
});

describe('a card on its way in', () => {
  it('stands there pale, and is on the stage only once it is let go', () => {
    const { editing, seen, store } = bench(), hand = editing.carry('bench');
    hand.move(...px(0, 3));
    expect([seen.pale.map((p) => p.kind.id), store.state.site.items.length]).toEqual([['bench'], 2]);
    hand.drop(...px(0, 3));
    expect([seen.pale, store.state.site.items.length, store.state.picked]).toEqual([[], 3, [store.state.site.items[2].id]]);
    expect(store.state.site.items[2].at).toMatchObject({ x: 0, y: 3 });
  });

  it('is gone again without a trace when it isn’t let go over the floor', () => {
    const { editing, seen, store, site } = bench();
    editing.carry('bench').cancel();
    const hand = editing.carry('bench');
    hand.move(...px(0, 3));
    seen.flat = true;
    hand.drop(...px(0, 3));
    const back = editing.carry('bench');
    seen.flat = false;
    back.move(...px(1, 3));
    back.cancel();
    expect([seen.pale, store.state.site.items.length, site.canUndo()]).toEqual([[], 2, false]);
  });

  it('is turned in hand by quarters', () => {
    const { editing, seen, store } = bench(), hand = editing.carry('bench');
    expect(editing.turnInHand(1)).toBe(false);
    hand.move(...px(0, 3));
    const { yaw } = seen.pale[0].item.at;
    expect(editing.turnInHand(1)).toBe(true);
    hand.drop(...px(0, 3));
    expect(turned(store.state.site.items[2].at.yaw - yaw)).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe('a click that is asked for', () => {
  it('waits for something that fits', () => {
    const { editing, seen } = bench(), got: (string | null)[] = [];
    editing.choose((id) => id === 'bench-2', (id) => got.push(id));
    expect([editing.now.fits, seen.round]).toEqual([['bench-2'], 1]);
    expect([editing.answer('bench-1'), got]).toEqual([true, []]);
    expect([editing.answer('bench-2'), got]).toEqual([true, ['bench-2']]);
    expect([editing.answer('bench-2'), editing.now.fits, seen.round]).toEqual([false, [], 0]);
  });

  it('is given up by the floor, by picking something else, by asking anew, and by whoever asked', () => {
    const { editing, site } = bench(), got: (string | null)[] = [], ask = () => editing.choose(() => true, (id) => got.push(id));
    ask();
    editing.answer(null);
    ask();
    site.pick('bench-1');
    ask();
    const stop = ask();
    stop();
    stop();
    expect(got).toEqual([null, null, null, null]);
  });
});
