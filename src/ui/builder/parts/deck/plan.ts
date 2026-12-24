/** A base seen from above, to scale, its front to the right: the robot, its wheels or feet, and the free part of its deck. */
import type { Deck } from '../../../../core/build/parts/types';
import type { Place } from '../../../../core/build/recipe';
import { svg } from '../drawings/shapes';

export type Outline = 'round' | 'wheels' | 'feet';

export interface Plan {
  el: SVGSVGElement;
  /** Pixels a metre. */
  scale: number;
  /** Where a place on the deck is drawn, and the place under a point of the drawing. */
  at(p: { x: number; y: number }): [number, number];
  place(x: number, y: number): { x: number; y: number };
}

/** Room round the robot, for the arm's foot that sticks out over an edge. */
const EDGE = 14;
const RULER_PX = 64;

const nice = (most: number): number => [1, 0.5, 0.2, 0.1, 0.05].find((m) => m <= most) ?? 0.02;

function contact([x, y]: [number, number], outline: Outline, length: number): SVGElement {
  if (outline === 'feet') return svg('circle', { class: 'plan-foot', cx: x, cy: y, r: Math.max(3.5, 0.03 * length) });
  const long = 0.2 * length, wide = 0.4 * long;
  return svg('rect', { class: 'plan-foot', x: x - long / 2, y: y - wide / 2, width: long, height: wide, rx: wide / 4 });
}

export function deckPlan(deck: Deck, outline: Outline, width: number, height: number): Plan {
  const [ahead, behind, left, right] = deck.span, scale = Math.min((width - 2 * EDGE) / (ahead + behind), (height - 2 * EDGE) / (left + right));
  const long = (ahead + behind) * scale, wide = (left + right) * scale, x0 = (width - long) / 2 + behind * scale, y0 = (height - wide) / 2 + left * scale;
  const at = ({ x, y }: { x: number; y: number }): [number, number] => [x0 + x * scale, y0 - y * scale];
  const corner = at({ x: -behind, y: left }), free = deck.middle ?? [0, 0], topLeft = at({ x: free[0] - deck.size[0] / 2, y: free[1] + deck.size[1] / 2 });
  const mark = nice(RULER_PX / scale), spot = at({ x: 0, y: 0 });
  const body = outline === 'round'
    ? svg('ellipse', { class: 'plan-body', cx: corner[0] + long / 2, cy: corner[1] + wide / 2, rx: long / 2, ry: wide / 2 })
    : svg('rect', { class: 'plan-body', x: corner[0], y: corner[1], width: long, height: wide, rx: 0.12 * wide });
  const words = (x: number, y: number, text: string, anchor: string) => {
    const el = svg('text', { class: 'plan-word', x, y, 'text-anchor': anchor });
    el.textContent = text;
    return el;
  };
  const el = svg('svg', { class: 'plan', viewBox: `0 0 ${width} ${height}` },
    body, ...deck.stance.map((p) => contact(at({ x: p[0], y: p[1] }), outline, long)),
    svg('rect', { class: 'plan-free', x: topLeft[0], y: topLeft[1], width: deck.size[0] * scale, height: deck.size[1] * scale, rx: 3 }),
    svg('path', { class: 'plan-spot', d: `M${spot[0] - 4} ${spot[1]}h8M${spot[0]} ${spot[1] - 4}v8` }),
    svg('path', { class: 'plan-ruler', d: `M6 ${height - 10}v4h${mark * scale}v-4` }), words(6 + (mark * scale) / 2, height - 12, `${100 * mark} cm`, 'middle'),
    words(width - 5, 12, 'Front ›', 'end'));
  return { el, scale, at, place: (x, y) => ({ x: (x - x0) / scale, y: (y0 - y) / scale }) };
}

/** The arm's foot at its place, with a mark for the way it faces. */
export function footMark(plan: Plan, radius: number): { el: SVGGElement; move(at: Place): void } {
  const r = Math.max(7, radius * plan.scale), tip = r - 2.5, half = Math.min(5, 0.45 * r);
  // A finger needs more to take hold of than a small foot gives.
  const el = svg('g', { class: 'plan-arm', tabindex: 0, role: 'application' },
    svg('circle', { class: 'plan-grip', r: Math.max(r + 4, 20) }), svg('circle', { class: 'plan-ring', r }),
    svg('path', { class: 'plan-facing', d: `M${tip} 0L${tip - 1.5 * half} ${-half}V${half}Z` }), svg('circle', { class: 'plan-axis', r: 1.8 }));
  return {
    el,
    move(at) {
      const [x, y] = plan.at(at);
      el.setAttribute('transform', `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${((-at.yaw * 180) / Math.PI).toFixed(2)})`);
    },
  };
}
