/** A stage worked on by hand, for tests without a page: seen from straight above, its middle at pixel 500, 500 and a metre 100 px long. */
import { vi } from 'vitest';
import { Editing } from '@/app/controller/site/edit/editing';
import type { Studio } from '@/app/controller/studio/studio';
import type { Placed } from '@/core/site/layout';
import type { Item } from '@/core/site/types';
import { deskOf } from './site-desk';

export const px = (x: number, y: number): [number, number] => [500 + 100 * x, 500 - 100 * y];

export function handsOn(items: Item[], keys = ['main']) {
  const desk = deskOf(items, keys), { store, site } = desk, frames: ((dt: number) => void)[] = [], page = new EventTarget(), said: string[] = [];
  const seen = { pale: [] as readonly Placed[], round: 0, shifts: [] as [number, number][], robot: null as { key: string; d: number } | null, flat: false };
  const box = { left: 0, top: 0, right: 1000, bottom: 1000, width: 1000, height: 1000 };
  const canvas = Object.assign(new EventTarget(), { clientHeight: 1000, style: { cursor: '' }, getBoundingClientRect: () => box, setPointerCapture() {} });
  const viewport = {
    canvas, onFrame: (fn: (dt: number) => void) => void frames.push(fn), robotHit: () => seen.robot,
    aim: { ray: (x: number, y: number) => ({ from: [(x - 500) / 100, (500 - y) / 100, 20], dir: seen.flat ? [1, 0, 0] : [0, 0, -1] }) },
    siteCamera: { size: 5, middle: () => ({ x: 0, y: 0, yaw: 0 }), shift: (...by: [number, number]) => void seen.shifts.push(by) },
    site: { imagine: (things: readonly Placed[]) => void (seen.pale = things), point: (things: readonly unknown[]) => void (seen.round = things.length) },
  };
  vi.stubGlobal('window', globalThis);
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('getSelection', () => null);
  const studio = { store, site, viewport, take: (key: string) => store.set({ activeKey: key }) } as unknown as Studio, editing = new Editing(studio);
  editing.say = (text) => void said.push(text);
  const event = (type: string, more: object) => Object.assign(new Event(type, { cancelable: true }), { shiftKey: false, altKey: false, metaKey: false, ctrlKey: false, ...more });
  return {
    ...desk, studio, editing, seen, said,
    frame: (dt = 1 / 60) => frames.forEach((fn) => fn(dt)),
    /** A pointer event at a spot of the floor (m). */
    point: (type: string, x: number, y: number, more: object = {}) => { const [clientX, clientY] = px(x, y); return canvas.dispatchEvent(event(type, { clientX, clientY, pointerId: 1, pointerType: 'mouse', button: 0, buttons: type === 'pointermove' ? 0 : 1, ...more })); },
    /** Whether the key was used. */
    press: (key: string, more: object = {}) => !page.dispatchEvent(event('keydown', { key, ...more })),
    page, event, canvas,
  };
}
