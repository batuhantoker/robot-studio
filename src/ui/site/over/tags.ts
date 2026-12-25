/** What is said over the stage: the name of what is pointed at, and what something in hand has caught on, with its lines. */
import type { Doing } from '../../../app/controller/site/edit/now';
import type { Vec3 } from '../../../core/math/linear/vec';
import type { Hold } from '../../../core/site/edit/snap';
import { h } from '../../dom/h';
import type { Desk } from '../desk';
import { nameOf } from '../picked/picked';
import type { Layer, Px } from './layer';

/** So long the pointer rests on something before its name comes. */
const NAME_MS = 400;
/** Above the pointer, and above a finger (px). */
const OVER = 24, FINGER = 56;
/** A gap to a neighbour is told up to here (m). */
const FAR = 3;

/** So near to the edge that it can still be read. */
const within = (v: number, size: number, room: number): number => Math.max(room, Math.min(v, size - room));

const floor = ([x, y]: readonly [number, number]): Vec3 => [x, y, 0.01];

export function mountTags(desk: Desk, layer: Layer): () => void {
  const { editing } = desk, name = h('div.site-tag', { hidden: true }), says = h('div.site-tag', { hidden: true }), gap = h('div.site-tag', { hidden: true }), joint = h('i.site-joint', { hidden: true });
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), lines = [0, 1, 2].map(() => document.createElementNS('http://www.w3.org/2000/svg', 'line'));
  svg.classList.add('site-svg');
  svg.append(...lines);
  layer.el.append(svg, joint, gap, says, name);
  const finger = matchMedia('(pointer: coarse)');
  let pointed: string | null = null, since = 0;
  const text = (el: HTMLElement, to: string) => el.textContent !== to && (el.textContent = to);

  const caught = ({ hold, ids, kind }: Doing): string => {
    if (hold?.by === 'end') return hold.with === ids[0] ? '' : `Joins ${nameOf(desk, hold.with)}`;
    return hold?.by !== 'wall' ? '' : kind?.opens ? 'In the wall' : 'On the wall';
  };
  const draw = (hold: Hold | null) => {
    const all = hold?.by === 'edge' ? [...hold.lines, ...(hold.gap && hold.gap.metres < FAR ? [hold.gap] : [])] : [];
    lines.forEach((l, i) => {
      const [a, b] = all[i] ? [layer.on(floor(all[i].from)), layer.on(floor(all[i].to))] : [null, null];
      l.style.display = a && b ? '' : 'none';
      if (a && b) for (const [k, v] of Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y })) l.setAttribute(k, v.toFixed(1));
    });
    const between = hold?.by === 'edge' && hold.gap && hold.gap.metres < FAR ? hold.gap : null;
    if (between) text(gap, `${+between.metres.toFixed(2)} m`);
    layer.put(gap, between ? layer.on(floor([(between.from[0] + between.to[0]) / 2, (between.from[1] + between.to[1]) / 2])) : null);
    layer.put(joint, hold?.by === 'end' ? layer.on([hold.at.x, hold.at.y, hold.at.z]) : null);
  };

  return () => {
    const { x, y, doing, hint, pointed: now } = editing.now, from = layer.from({ x, y: y - (finger.matches ? FINGER : OVER) }), at: Px = { x: within(from.x, layer.wide, 48), y: within(from.y, layer.high, 18) };
    if (now !== pointed) [pointed, since] = [now, performance.now()];
    const resting = !!pointed && (x || y) && !doing && performance.now() - since > NAME_MS;
    if (resting) text(name, nameOf(desk, pointed!));
    layer.put(name, resting ? at : null);
    draw(doing?.hold ?? null);
    const said = hint ?? [doing?.says, doing && caught(doing)].filter(Boolean).join(' · ');
    if (said) text(says, said);
    layer.put(says, said ? at : null);
  };
}
