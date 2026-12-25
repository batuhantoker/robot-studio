/** Elements over the picture that go along with points of the stage. */
import type { Vec3 } from '../../../core/math/linear/vec';
import { h } from '../../dom/h';
import type { Desk } from '../desk';

export interface Px {
  x: number;
  y: number;
}

export interface Layer {
  el: HTMLElement;
  /** A point of the stage, or a client pixel, in this layer; null behind the camera. */
  on(p: Vec3): Px | null;
  from(client: Px): Px;
  /** Put an element there, or away with null. */
  put(el: HTMLElement, at: Px | null): void;
  readonly wide: number;
  readonly high: number;
}

export function overLayer(desk: Pick<Desk, 'pixel'>): Layer {
  const el = h('div.site-over'), size = { left: 0, top: 0, width: 0, height: 0 };
  const measure = () => Object.assign(size, (({ left, top, width, height }) => ({ left, top, width, height }))(el.getBoundingClientRect()));
  new ResizeObserver(measure).observe(el);
  addEventListener('resize', measure);
  const from = ({ x, y }: Px): Px => ({ x: x - size.left, y: y - size.top });
  return {
    el, from,
    on: (p) => { const at = desk.pixel(p); return at && from(at); },
    put(e, at) {
      const to = at ? `${at.x.toFixed(1)}px ${at.y.toFixed(1)}px` : '';
      if (e.hidden !== !at) e.hidden = !at;
      if (at && e.style.translate !== to) e.style.translate = to;
    },
    get wide() { return size.width; },
    get high() { return size.height; },
  };
}

/** Which way one point is from another on the screen, one pixel long. */
export function wayTo(a: Px, b: Px | null): Px {
  const x = b ? b.x - a.x : 0, y = b ? b.y - a.y : 0, long = Math.hypot(x, y);
  return long < 1e-3 ? { x: 1, y: 0 } : { x: x / long, y: y / long };
}
