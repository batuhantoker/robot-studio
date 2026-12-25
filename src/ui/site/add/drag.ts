/** A card taken with the mouse, or held with a finger, on its way to the stage. */
import { h } from '../../dom/h';
import type { Carry } from '../desk';

/** So far a mouse moves before it is a drag, and a finger before it no longer holds still (px). */
const SLOP = 4, STILL = 10;
const HOLD_MS = 350;
/** What a finger carries floats this far above it, where it can be seen (px). */
const LIFT = 40;

interface Point {
  x: number;
  y: number;
}

export interface Taken {
  hand: Carry;
  /** Shown by the pointer until it is over the stage, where the thing itself goes along. */
  art: Element;
}

const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Nothing of the page between the pointer and the stage. */
function overStage(x: number, y: number): boolean {
  const top = document.elementFromPoint(x, y);
  return !!top?.closest('.stagewrap') && !top.closest('.hud, .stage-tools');
}

/** In hand from here on; `put` ends it, on the stage or not. It has to move first: on its side a phone has the stage right under the finger. */
function carried({ hand, art }: Taken, touch: boolean, from: Point): { to(p: Point): void; put(back: boolean): void } {
  const shown = h('div.site-carried', {}, art), { classList } = document.body;
  let at = from, on = false, moved = false;
  document.body.append(shown);
  classList.add('carrying');
  return {
    to(p) {
      at = { x: p.x, y: touch ? p.y - LIFT : p.y };
      moved ||= apart(p, from) > STILL;
      on = moved && overStage(at.x, at.y);
      classList.toggle('over-stage', on);
      shown.style.translate = `${at.x}px ${at.y}px`;
      if (moved) hand.move(at.x, at.y);
    },
    put(back) {
      shown.remove();
      classList.remove('carrying', 'over-stage');
      if (on && !back) hand.drop(at.x, at.y);
      else hand.cancel();
    },
  };
}

function within(el: Element, { x, y }: Point): boolean {
  const { left, right, top, bottom } = el.getBoundingClientRect();
  return x >= left && x <= right && y >= top && y <= bottom;
}

/** `take` is asked when a drag begins; null keeps the card where it is. */
export function draggable(el: HTMLElement, take: () => Taken | null): void {
  let press: { id: number; touch: boolean; at: Point; from: Point } | null = null;
  let held: ReturnType<typeof carried> | null = null, timer = 0, dragged = false;

  const lift = () => {
    const taken = press && take();
    if (!taken || !press) return;
    // A mouse that never leaves the card meant to click it.
    dragged = press.touch;
    held = carried(taken, press.touch, press.at);
    el.blur();
    held.to(press.at);
    addEventListener('keydown', onKey, { capture: true });
    addEventListener('pointerdown', putBack, { capture: true });
  };
  const end = (back: boolean) => {
    clearTimeout(timer);
    const was = held;
    dragged ||= !!was && back;
    press = held = null;
    removeEventListener('keydown', onKey, { capture: true });
    removeEventListener('pointerdown', putBack, { capture: true });
    was?.put(back);
  };
  /** A second finger, wherever it comes down. */
  const putBack = () => end(true);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    // It ends the drag and nothing else.
    e.stopImmediatePropagation();
    end(true);
  };

  el.addEventListener('pointerdown', (e) => {
    if (press) return end(true);
    if (e.button) return;
    const at = { x: e.clientX, y: e.clientY }, id = e.pointerId, touch = e.pointerType !== 'mouse';
    press = { id, touch, at, from: at };
    dragged = false;
    if (touch) timer = window.setTimeout(lift, HOLD_MS);
    else el.setPointerCapture(id);
  });
  el.addEventListener('pointermove', (e) => {
    if (e.pointerId !== press?.id) return;
    press.at = { x: e.clientX, y: e.clientY };
    const far = apart(press.at, press.from);
    if (!held && press.touch && far > STILL) return end(true);
    if (!held && !press.touch && far >= SLOP) lift();
    if (!held) return;
    held.to(press.at);
    dragged ||= !within(el, press.at);
  });
  el.addEventListener('pointerup', (e) => e.pointerId === press?.id && end(false));
  for (const lost of ['pointercancel', 'lostpointercapture'] as const) el.addEventListener(lost, (e) => e.pointerId === press?.id && end(true));
  // Letting go of what was carried is no click on the card.
  el.addEventListener('click', (e) => dragged && e.detail && e.stopImmediatePropagation(), { capture: true });
  // The panel must not scroll under what is held, nor a menu open for the long press.
  el.addEventListener('touchmove', (e) => held && e.cancelable && e.preventDefault(), { passive: false });
  el.addEventListener('contextmenu', (e) => press?.touch && e.preventDefault());
}
