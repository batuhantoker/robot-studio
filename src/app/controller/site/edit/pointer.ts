/** Mouse and finger on the stage: a click picks, and what is picked can be dragged. A drag from anywhere else turns the view. */
import type { Studio } from '../../studio/studio';
import type { Editing } from './editing';
import { type Under, underPixel } from './under';

/** So far a pointer goes before it drags; a finger is less steady (px). */
const SLOP = { mouse: 4, touch: 10 };
const HINT = 'Click it first, then drag it.', HINT_MS = 2000;
/** Robots are fine meshes: asking for them takes at most this part of the time while the pointer only passes. */
const PART = 8;

interface Press {
  id: number;
  x: number;
  y: number;
  slop: number;
  on: Under | null;
  /** It was on something that is picked: from here on it moves that, not the view. */
  mine: boolean;
}

export function bindSitePointer(studio: Studio, editing: Editing): void {
  const { viewport, store, site } = studio, { canvas } = viewport;
  let press: Press | null = null, fingers = 0, learned = false, hinting = 0, robotsAgain = 0;
  const cursor = (to: string) => canvas.style.cursor !== to && (canvas.style.cursor = to);
  const hint = (on: boolean) => {
    clearTimeout(hinting);
    editing.hint(on ? HINT : null);
    if (on) hinting = window.setTimeout(() => editing.hint(null), HINT_MS);
  };

  const pass = (e: PointerEvent) => {
    const began = performance.now(), robots = began >= robotsAgain, on = underPixel(studio, e.clientX, e.clientY, robots);
    if (robots) robotsAgain = performance.now() + PART * (performance.now() - began);
    const was = editing.now.pointed, still = !robots && was !== null && store.state.scene.some((r) => r.key === was);
    editing.point(e.clientX, e.clientY, still ? was : on?.id ?? null);
    const { pointed, fits } = editing.now;
    cursor(!pointed ? '' : fits.length ? (fits.includes(pointed) ? 'pointer' : 'not-allowed') : store.state.picked.includes(pointed) ? 'move' : 'pointer');
  };

  const click = (on: Under | null, more: boolean) => {
    if (editing.answer(on && !on.robot ? on.id : null)) return;
    const { picked, activeKey } = store.state, id = on?.id;
    if (!id) return more || site.pick();
    // Whoever is clicked is in control from then on, as everywhere.
    if (on.robot && id !== activeKey) studio.take(id);
    if (!more) return site.pick(id);
    site.pick(...(picked.includes(id) ? picked.filter((o) => o !== id) : [...picked, id]));
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (!editing.building) return;
    fingers += e.pointerType === 'mouse' ? 0 : 1;
    if (press || fingers > 1) {
      // A second finger moves the view: what was in hand goes back.
      editing.cancel();
      press = null;
      return;
    }
    if (e.button || editing.now.doing) return;
    const on = underPixel(studio, e.clientX, e.clientY), mine = !!on && store.state.picked.includes(on.id) && !editing.now.fits.length;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, slop: SLOP[e.pointerType === 'mouse' ? 'mouse' : 'touch'], on, mine };
    editing.point(e.clientX, e.clientY, null);
    if (!mine) return;
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
  }, { capture: true });

  canvas.addEventListener('pointermove', (e) => {
    if (!editing.building) return;
    if (editing.now.doing) {
      cursor('grabbing');
      return editing.move(e.clientX, e.clientY, e.altKey);
    }
    if (!press) return e.buttons || e.pointerType !== 'mouse' ? undefined : pass(e);
    if (e.pointerId !== press.id || Math.hypot(e.clientX - press.x, e.clientY - press.y) < press.slop) return;
    if (press.mine && press.on) {
      const { id, height } = press.on;
      learned = true;
      editing.take([id, ...store.state.picked.filter((o) => o !== id)], press.x, press.y, height);
      editing.move(e.clientX, e.clientY, e.altKey);
    } else if (press.on && !learned && !editing.now.hint) {
      editing.point(e.clientX, e.clientY, null);
      hint(true);
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (e.pointerType !== 'mouse') fingers = Math.max(0, fingers - 1);
    if (!editing.building) return;
    const was = press;
    press = null;
    if (editing.now.doing) return editing.drop();
    if (was && e.pointerId === was.id && Math.hypot(e.clientX - was.x, e.clientY - was.y) < was.slop) click(was.on, e.shiftKey);
  }, { capture: true });
  for (const lost of ['pointercancel', 'lostpointercapture'] as const) canvas.addEventListener(lost, () => {
    if (lost === 'pointercancel') fingers = 0;
    press = null;
    if (editing.building && editing.now.doing?.what !== 'carry') editing.cancel();
  });
  canvas.addEventListener('pointerleave', () => editing.building && !press && editing.point(0, 0, null));
  store.on(['mode'], () => {
    press = null;
    cursor('');
  });
}
