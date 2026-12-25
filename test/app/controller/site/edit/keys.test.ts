import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bindSiteKeys } from '@/app/controller/site/edit/keys';
import { handsOn, px } from '../../../../support/hands-on';
import { chain, item } from '../../../../support/site';
import { thing } from '../../../../support/site-desk';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

function stage(items = [item('bench-1', 2, 0), item('bench-2', -3, 0)]) {
  const all = handsOn(items), acts = { copy: vi.fn(), remove: vi.fn() };
  bindSiteKeys(all.studio, all.editing, acts);
  return { ...all, acts, at: (id: string) => thing(all.store.state.site, id).at };
}

describe('arrow keys', () => {
  it('move what is picked as it is seen, and a few quick ones are one step to undo', () => {
    const { site, press, at } = stage();
    site.pick('bench-1');
    press('ArrowRight');
    press('ArrowUp', { shiftKey: true });
    press('ArrowUp');
    expect([at('bench-1').x, at('bench-1').y, site.canUndo()]).toEqual([expect.closeTo(2.1, 9), expect.closeTo(1.1, 9), false]);
    vi.advanceTimersByTime(700);
    expect(site.canUndo()).toBe(true);
    site.undo();
    expect([at('bench-1'), site.canUndo()]).toEqual([expect.objectContaining({ x: 2, y: 0 }), false]);
  });

  it('are kept before anything else is done', () => {
    const { site, press, at } = stage();
    site.pick('bench-1');
    press('ArrowRight');
    press('z', { metaKey: true });
    expect([at('bench-1').x, site.canRedo()]).toEqual([2, true]);
    press('ArrowRight');
    site.pick('bench-2');
    expect(site.canUndo()).toBe(true);
  });

  it('leave a joined piece in its line and say so, until all of the line is picked', () => {
    const { site, press, said, at } = stage(chain({ x: 0, y: 0, yaw: 0 }, ['belt-1'], ['belt-2'])), x = at('belt-1').x;
    site.pick('belt-1');
    press('ArrowRight');
    expect([at('belt-1').x, said.length]).toEqual([x, 1]);
    press('a', { metaKey: true });
    press('ArrowRight');
    expect(at('belt-1').x).toBeCloseTo(x + 0.1, 9);
  });
});

it('R turns by a quarter, or what is in hand', () => {
  const { site, editing, seen, press, at } = stage();
  site.pick('bench-1');
  press('r');
  expect(at('bench-1').yaw).toBeCloseTo(Math.PI / 2, 9);
  press('R', { shiftKey: true });
  expect(at('bench-1').yaw).toBeCloseTo(0, 9);
  editing.carry('bench').move(...px(0, 3));
  const { yaw } = seen.pale[0].item.at;
  press('r');
  expect([seen.pale[0].item.at.yaw === yaw, at('bench-1').yaw]).toEqual([false, expect.closeTo(0, 9)]);
});

it('⌘A picks the line first, then everything', () => {
  const { store, site, press } = stage([...chain({ x: 0, y: 0, yaw: 0 }, ['belt-1'], ['belt-2']), item('bench-1', 0, 4)]);
  site.pick('belt-1');
  press('a', { ctrlKey: true });
  expect([...store.state.picked].sort()).toEqual(['belt-1', 'belt-2']);
  press('a', { ctrlKey: true });
  expect([...store.state.picked].sort()).toEqual(['belt-1', 'belt-2', 'bench-1', 'main']);
});

it('Esc calls off a drag, then a question, then what is picked', () => {
  const { editing, store, site, press } = stage(), got = vi.fn();
  site.pick('bench-1');
  editing.choose(() => true, got);
  editing.take(['bench-1'], ...px(2, 0), 0);
  press('Escape');
  expect([editing.now.doing, got.mock.calls.length, store.state.picked.length]).toEqual([null, 0, 1]);
  press('Escape');
  expect([got.mock.calls, store.state.picked.length]).toEqual([[[null]], 1]);
  press('Escape');
  expect(store.state.picked).toEqual([]);
});

it('does the rest with what is picked only, and nothing in another mode or while something is typed', () => {
  const { store, site, press, acts, page, event } = stage(), run = () => store.state.surroundings.motion;
  expect([press('Delete'), press('d', { metaKey: true }), press('x')]).toEqual([true, true, false]);
  expect([acts.copy.mock.calls.length, acts.remove.mock.calls.length]).toEqual([0, 0]);
  site.pick('bench-1');
  press('Backspace');
  press('d', { metaKey: true });
  expect([acts.copy.mock.calls.length, acts.remove.mock.calls.length]).toEqual([1, 1]);
  const was = run();
  press(' ');
  expect(run()).toBe(!was);
  const typed = event('keydown', { key: 'r' });
  Object.defineProperty(typed, 'target', { value: { closest: (of: string) => (of.includes('input') ? {} : null) } });
  page.dispatchEvent(typed);
  store.set({ mode: 'pose', picked: ['bench-1'] });
  expect(press('r')).toBe(false);
  expect(store.state.site.items[0].at.yaw).toBe(0);
});
