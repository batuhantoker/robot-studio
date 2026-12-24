/** A stick for the thumb, and a button that counts for as long as it is held. */
import { h } from '../dom/h';

/** Inside this fraction of the stick's travel nothing moves, so a resting thumb doesn't creep. */
const DEAD = 0.12;

/** `tilt` hears how far it is pushed: x to the right and y up, each -1 to 1. `drop` lets go of it. */
export function thumbStick(title: string, tilt: (x: number, y: number) => void): { el: HTMLElement; drop(): void } {
  const knob = h('div.pilot-stick-knob');
  const el = h('div.pilot-stick', { title }, knob);
  let finger: number | null = null;
  const move = (e: PointerEvent) => {
    const r = el.getBoundingClientRect(), R = r.width / 2;
    let [x, y] = [e.clientX - (r.left + R), e.clientY - (r.top + R)];
    const n = Math.hypot(x, y), travel = 0.62 * R;
    if (n > travel) [x, y] = [(x * travel) / n, (y * travel) / n];
    knob.style.transform = `translate(${x}px, ${y}px)`;
    const shape = (v: number) => (Math.abs(v) < DEAD ? 0 : Math.sign(v) * (Math.abs(v) - DEAD) / (1 - DEAD));
    tilt(shape(x / travel), shape(-y / travel));
  };
  const release = () => {
    finger = null;
    knob.style.transform = '';
    tilt(0, 0);
  };
  el.addEventListener('pointerdown', (e) => {
    finger = e.pointerId;
    el.setPointerCapture(e.pointerId);
    move(e);
  });
  el.addEventListener('pointermove', (e) => e.pointerId === finger && move(e));
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, release);
  return { el, drop: () => finger !== null && release() };
}

/** `held` hears `v` when it is pressed and 0 when it is let go. */
export function heldButton(label: string, title: string, v: number, held: (v: number) => void): HTMLElement {
  const b = h('button.tb.pilot-pad', { title }, label);
  b.addEventListener('pointerdown', (e) => {
    b.setPointerCapture(e.pointerId);
    held(v);
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => held(0));
  return b;
}
