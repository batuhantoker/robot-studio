import { describe, expect, it, vi } from 'vitest';
import { bindSitePointer } from '@/app/controller/site/edit/pointer';
import { handsOn } from '../../../../support/hands-on';
import { item } from '../../../../support/site';
import { thing } from '../../../../support/site-desk';

function stage() {
  const all = handsOn([item('bench-1', 2, 0), item('bench-2', -3, 0)], ['main', 'r2']);
  bindSitePointer(all.studio, all.editing);
  const click = (x: number, y: number, more = {}) => (all.point('pointerdown', x, y, more), all.point('pointerup', x, y, more));
  return { ...all, click };
}

describe('a click', () => {
  it('picks what is under it, with Shift one more or one less, and the floor lets go', () => {
    const { store, click } = stage(), picked = () => store.state.picked;
    click(2, 0);
    expect(picked()).toEqual(['bench-1']);
    click(-3, 0, { shiftKey: true });
    expect(picked()).toEqual(['bench-1', 'bench-2']);
    click(2, 0, { shiftKey: true });
    expect(picked()).toEqual(['bench-2']);
    click(0, 3);
    expect(picked()).toEqual([]);
  });

  it('puts a robot in control, and does nothing in another mode', () => {
    const { store, seen, click } = stage();
    seen.robot = { key: 'r2', d: 5 };
    click(0, 3);
    expect([store.state.picked, store.state.activeKey]).toEqual([['r2'], 'r2']);
    store.set({ mode: 'pose', picked: [] });
    click(2, 0);
    expect(store.state.picked).toEqual([]);
  });

  it('answers what is asked for', () => {
    const { editing, store, click } = stage(), got = vi.fn();
    editing.choose((id) => id === 'bench-2', got);
    click(2, 0);
    click(-3, 0);
    expect([got.mock.calls, store.state.picked]).toEqual([[['bench-2']], []]);
  });
});

describe('a drag', () => {
  it('moves what is picked, and nothing else hears of it', () => {
    const { store, site, point, canvas } = stage(), camera = vi.fn();
    canvas.addEventListener('pointerdown', camera);
    site.pick('bench-1');
    point('pointerdown', 2, 0);
    point('pointermove', 2.02, 0, { buttons: 1 });
    expect(site.plant.layout.items.get('bench-1')!.item.at.x).toBe(2);
    point('pointermove', 2, 3, { buttons: 1, altKey: true });
    point('pointerup', 2, 3);
    expect([thing(store.state.site, 'bench-1').at.y, camera.mock.calls.length, store.state.picked]).toEqual([3, 0, ['bench-1']]);
  });

  it('from anything else is for the view, which is said once', () => {
    vi.useFakeTimers();
    const { editing, store, point, canvas, site } = stage(), camera = vi.fn();
    canvas.addEventListener('pointerdown', camera);
    const drag = () => { point('pointerdown', 2, 0); point('pointermove', 2, 3, { buttons: 1 }); const said = editing.now.hint; point('pointerup', 2, 3); return said; };
    expect([drag(), camera.mock.calls.length, thing(store.state.site, 'bench-1').at.y, store.state.picked]).toEqual(['Click it first, then drag it.', 1, 0, []]);
    vi.advanceTimersByTime(2100);
    expect(editing.now.hint).toBeNull();
    site.pick('bench-1');
    drag();
    site.pick();
    expect(drag()).toBeNull();
    vi.useRealTimers();
  });

  it('ends with a second finger, and what was in hand goes back', () => {
    const { editing, store, site, point } = stage(), finger = { pointerType: 'touch', buttons: 1 };
    site.pick('bench-1');
    point('pointerdown', 2, 0, finger);
    point('pointermove', 2, 3, finger);
    expect(editing.now.doing).not.toBeNull();
    point('pointerdown', 0, 0, { ...finger, pointerId: 2 });
    expect([editing.now.doing, thing(store.state.site, 'bench-1').at.y, site.canUndo()]).toEqual([null, 0, false]);
    point('pointerup', 2, 3, finger);
    point('pointerup', 0, 0, { ...finger, pointerId: 2 });
    expect(store.state.picked).toEqual(['bench-1']);
  });
});

it('shows what it passes over by a line and the cursor', () => {
  const { editing, seen, site, point, canvas } = stage(), pass = (x: number, y: number) => { point('pointermove', x, y); return [editing.now.pointed, seen.round, canvas.style.cursor]; };
  expect(pass(2, 0)).toEqual(['bench-1', 1, 'pointer']);
  site.pick('bench-1');
  expect(pass(2.1, 0).slice(0, 1).concat(canvas.style.cursor)).toEqual(['bench-1', 'move']);
  expect(pass(0, 3)).toEqual([null, 0, '']);
  point('pointermove', 2, 0);
  point('pointerleave', 2, 0);
  expect(editing.now.pointed).toBeNull();
});
