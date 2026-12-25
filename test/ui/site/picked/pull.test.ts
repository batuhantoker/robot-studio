import { beforeEach, describe, expect, it, vi } from 'vitest';
import { adjusted } from '@/ui/site/picked/edits';
import { puller } from '@/ui/site/picked/pull';
import { deskOf, thing } from '../../../support/site/desk';
import { item } from '../../../support/site/made';

const heard = new Map<string, (e: object) => void>(), frames = new Map<number, () => void>();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  for (const all of [heard, frames]) all.clear();
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('addEventListener', (type: string, fn: (e: object) => void) => heard.set(type, fn));
  vi.stubGlobal('requestAnimationFrame', (fn: () => void) => frames.set(frames.size + 1, fn).size);
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});

function start() {
  const { store, site } = deskOf([item('belt-1'), item('belt-2', 0, 3)]), refresh = vi.fn(), pull = puller({ store, site }, refresh);
  const pointer = { pointerId: 1, isPrimary: true, clientX: 50, clientY: 20 }, prevented = { preventDefault() {}, stopImmediatePropagation() {} };
  return {
    store, site, pull, refresh,
    length: () => Number(thing(store.state.site, 'belt-1').set.length ?? 2),
    to: (length: number) => pull.to((from) => adjusted(from, 'belt-1', { length })),
    draw() {
      const all = [...frames.values()];
      frames.clear();
      all.forEach((fn) => fn());
    },
    press(pointerType = 'mouse') {
      heard.get('pointerdown')!(pointer);
      pull.hold({ ...pointer, pointerType });
    },
    move: (x: number, y = 0) => heard.get('pointermove')!({ ...pointer, clientX: 50 + x, clientY: 20 + y }),
    letGo: (how = 'pointerup') => heard.get(how)!(pointer),
    key: (key: string) => heard.get('keydown')!({ key, ...prevented }),
  };
}

describe('a slider that is pulled', () => {
  it('has the stage follow frame by frame, and is one step to undo', () => {
    const s = start();
    s.press();
    for (const v of [3, 3.5, 4]) s.to(v);
    expect(s.length()).toBe(2);
    s.draw();
    expect([s.length(), s.site.canUndo()]).toEqual([4, false]);
    s.to(5);
    s.letGo();
    expect([s.length(), s.site.canUndo()]).toEqual([5, true]);
    s.site.undo();
    expect([s.length(), s.site.canUndo()]).toEqual([2, false]);
  });

  it('goes back with Escape, and does nothing more until it is taken again', () => {
    const s = start();
    s.press();
    s.to(4);
    s.draw();
    s.key('Escape');
    expect(s.length()).toBe(2);
    s.to(6);
    s.draw();
    s.letGo();
    expect([s.length(), s.site.canUndo()]).toEqual([2, false]);
    s.press();
    s.to(3);
    s.letGo();
    expect(s.length()).toBe(3);
  });

  it('is no step when it ends where it began', () => {
    const s = start(), was = s.store.state.site;
    s.press();
    s.to(4);
    s.draw();
    s.to(2);
    s.letGo();
    expect([s.store.state.site === was, s.site.canUndo()]).toEqual([true, false]);
  });

  it('goes on from what someone else changed meanwhile', () => {
    const s = start();
    s.press();
    s.to(4);
    s.draw();
    s.site.remove('belt-2');
    s.to(5);
    s.draw();
    s.letGo();
    expect([s.length(), s.store.state.site.items.length]).toEqual([5, 1]);
  });

  it('is settled before something else is taken hold of', () => {
    const s = start();
    s.press();
    s.to(4);
    s.press();
    expect([s.length(), s.site.canUndo()]).toEqual([4, true]);
  });
});

describe('a slider under a finger', () => {
  it('waits with its first jump until the finger goes to the side, for it may scroll', () => {
    const s = start();
    s.press('touch');
    s.to(8);
    s.draw();
    for (const [x, y] of [[0, 9], [2, 0], [8, -12]]) {
      s.move(x, y);
      s.draw();
      expect(s.length()).toBe(2);
    }
    s.move(-14, -12);
    s.draw();
    expect(s.length()).toBe(8);
    s.letGo();
    expect(s.length()).toBe(8);
  });

  it('is put back when it was a scroll, and takes a tap when it is let go', () => {
    const s = start();
    s.press('touch');
    s.to(8);
    s.letGo('pointercancel');
    expect([s.length(), s.site.canUndo(), s.refresh.mock.calls.length]).toEqual([2, false, 1]);
    s.press('touch');
    s.to(8);
    s.letGo();
    expect([s.length(), s.site.canUndo()]).toEqual([8, true]);
  });
});

describe('a setting that is stepped with the keys', () => {
  it('is kept as one step once no more come', () => {
    const s = start();
    for (const v of [2.1, 2.2, 2.3]) {
      s.key('ArrowUp');
      s.to(v);
      s.draw();
      vi.advanceTimersByTime(300);
    }
    expect([s.length(), s.site.canUndo()]).toEqual([2.3, false]);
    vi.advanceTimersByTime(600);
    expect([s.length(), s.site.canUndo()]).toEqual([2.3, true]);
    s.site.undo();
    expect([s.length(), s.site.canUndo()]).toEqual([2, false]);
  });

  it('is kept before any other key does its work, and goes back with Escape', () => {
    const s = start();
    s.to(3);
    s.key('Tab');
    expect([s.length(), s.site.canUndo()]).toEqual([3, true]);
    s.to(4);
    s.draw();
    s.key('Escape');
    expect(s.length()).toBe(3);
  });

  it('is kept when something else is picked', () => {
    const s = start();
    s.to(3);
    s.pull.keep();
    expect([s.length(), s.site.canUndo()]).toEqual([3, true]);
  });
});
