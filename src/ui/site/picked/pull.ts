/** A setting that is pulled or stepped through: the stage follows with every frame, and all of it is one step to undo. */
import type { Layout } from '../../../core/site/layout';
import type { Site } from '../../../core/site/types';
import type { Desk } from '../desk';

/** So long after the last key a setting counts as left alone. */
const QUIET_MS = 600;
/** A finger that went so far to the side pulls (px). */
const SIDEWAYS = 3;
const STEPS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Shift'];

/** The site with the setting as it is now, worked out from how all of it stood before the pull. */
export type Make = (from: Layout) => Site;

export interface Pull {
  /** A pointer took hold of a control: all it does until it lets go is one pull. */
  hold(e: Pick<PointerEvent, 'pointerId' | 'pointerType' | 'clientX' | 'clientY'>): void;
  /** Show the stage like this. From the keys it is kept once no more come. */
  to(make: Make): void;
  /** Keep what is shown now; a pointer that still holds on does nothing more. */
  keep(): void;
}

/** `refresh` fills in the controls again, as the stage is. */
export function puller({ store, site }: Pick<Desk, 'store' | 'site'>, refresh: () => void): Pull {
  let from: Layout | null = null, make: Make | null = null, seen: Site | null = null, frame = 0, timer = 0;
  /** What holds a control, and since where. A finger may yet turn out to scroll, so the stage waits until it goes sideways. */
  let hand: { id: number; x: number; y: number; waits: boolean; over: boolean } | null = null;

  const show = () => {
    frame = 0;
    if (from && make) site.preview((seen = make(from)));
  };
  const soon = () => (frame ||= requestAnimationFrame(show));
  const end = (keep: boolean) => {
    const was = from, now = make, shown = seen;
    if (!was || !now) return;
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    from = make = seen = null;
    frame = timer = 0;
    const next = keep ? now(was) : was.site;
    if (next !== was.site) site.change(next);
    else if (shown) site.drop();
    refresh();
  };

  store.on(['site'], (s) => {
    if (!from || s.site === seen) return;
    // Someone else changed the stage: the pull goes on from how it stands now.
    from = site.plant.layout;
    soon();
  });
  addEventListener('pointerdown', (e) => {
    if (!e.isPrimary) return;
    hand = null;
    end(true);
  }, true);
  addEventListener('pointermove', (e) => {
    if (e.pointerId !== hand?.id || !hand.waits) return;
    const aside = Math.abs(e.clientX - hand.x);
    if (aside < SIDEWAYS || aside < Math.abs(e.clientY - hand.y)) return;
    hand.waits = false;
    if (make) soon();
  }, true);
  const letGo = (keep: boolean) => (e: PointerEvent) => {
    if (e.pointerId !== hand?.id) return;
    hand = null;
    end(keep);
  };
  addEventListener('pointerup', letGo(true), true);
  addEventListener('pointercancel', letGo(false), true);
  addEventListener('keydown', (e) => {
    if (!from) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (hand) hand.over = true;
      end(false);
    } else if (timer && !STEPS.includes(e.key)) end(true);
  }, true);

  return {
    hold: ({ pointerId: id, pointerType, clientX: x, clientY: y }) => void (hand = { id, x, y, waits: pointerType === 'touch', over: false }),
    to(next) {
      if (hand?.over) return refresh();
      from ??= site.plant.layout;
      make = next;
      if (!hand?.waits) soon();
      if (hand) return;
      clearTimeout(timer);
      timer = window.setTimeout(() => end(true), QUIET_MS);
    },
    keep() {
      if (hand) hand.over = true;
      end(true);
    },
  };
}
