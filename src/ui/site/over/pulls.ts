/** The dots and the knob at what is picked. While something is in hand they are away. */
import type { Handle } from '../../../app/controller/site/edit/now';
import type { Vec3 } from '../../../core/math/linear/vec';
import { h } from '../../dom/h';
import { icon } from '../../shell/icons';
import type { Desk } from '../desk';
import { SIGN } from '../icons/signs';
import { type Dot, dotsOn, knobOn } from './dots';
import { type Layer, type Px, wayTo } from './layer';

/** The knob stands so far out from its corner (px). */
const OUT = 16;
const ARROWS = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'];

const arrow = ({ x, y }: Px): string => ARROWS[Math.round((Math.atan2(y, x) / Math.PI) * 4 + 8) % 4];

/** Gives back what to do with every frame. */
export function mountPulls(desk: Desk, layer: Layer): () => void {
  const { store, site, editing } = desk, kept = new Map<string, HTMLElement>();
  let dots: Dot[] = [], corners: Vec3[] = [];
  const pulls = (el: HTMLElement, handle: () => Handle) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      editing.grab(handle(), e);
    });
    layer.el.append(el);
    return el;
  };
  const knob = pulls(h('button.site-knob', { title: 'Drag to turn it', 'aria-label': 'Turn', tabindex: -1 }, icon(SIGN.turn)), () => ({ by: 'turn' }));

  const refresh = () => {
    const { mode, picked } = store.state, { layout } = site.plant, on = mode === 'stage';
    dots = on ? dotsOn(layout, picked) : [];
    corners = on ? knobOn(layout, picked, editing.robots()) : [];
    for (const [key, el] of kept) if (!dots.some((d) => d.key === key)) {
      el.remove();
      kept.delete(key);
    }
    for (const { key, title, handle: { by } } of dots) if (!kept.has(key)) {
      kept.set(key, pulls(h(`button.site-${by}`, { title, 'aria-label': title, tabindex: -1, hidden: true }), () => dots.find((d) => d.key === key)!.handle));
    }
  };
  store.on(['mode', 'picked', 'site'], refresh);
  refresh();

  return () => {
    const away = !!editing.now.doing;
    for (const { key, at, toward } of dots) {
      const el = kept.get(key)!, p = away ? null : layer.on(at);
      layer.put(el, p);
      if (p && toward) el.style.cursor = arrow(wayTo(p, layer.on(toward)));
    }
    const all = away ? [] : corners.map((c) => layer.on(c)), seen = all.filter((p) => p !== null), right = seen.length === 4 ? seen.reduce((a, b) => (b.x > a.x ? b : a)) : null;
    const mid = right && { x: seen.reduce((s, p) => s + p.x, 0) / 4, y: seen.reduce((s, p) => s + p.y, 0) / 4 }, way = right && wayTo(mid!, right);
    layer.put(knob, right && { x: right.x + way!.x * OUT, y: right.y + way!.y * OUT });
  };
}
