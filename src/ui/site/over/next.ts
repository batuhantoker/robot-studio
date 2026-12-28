/** "+" at every free end of what is picked, and what can come next there. */
import { type Choice, followed, followers } from '../../../core/site/edit/landing/next';
import type { Site } from '../../../core/site/types';
import { h, replace } from '../../dom/h';
import { makeRoom } from '../../shell/reveal';
import { icon } from '../../widgets/icons';
import type { Desk } from '../desk';
import { itemArt } from '../icons';
import { SIGN } from '../icons/signs';
import { type Open, opensOn } from './dots';
import { type Layer, type Px, wayTo } from './layer';

/** The "+" is so far beyond the end, and the strip so far from the "+" (px). */
const BEYOND = 34, ASIDE = 30;
/** Room kept to the edges of the stage: at the sides, below the tools and above the bar (px). */
const SIDE = 12, TOP = 62, FOOT = 78;

const artOf = ({ kind, set }: Choice): string => (kind === 'curve' && set?.side === 'right' ? 'curve-right' : kind);
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi));

export function mountNext(desk: Desk, layer: Layer): () => void {
  const { store, site, editing } = desk, strip = h('div.site-next', { role: 'menu', hidden: true }), pluses: HTMLElement[] = [];
  let ends: Open[] = [], open: Open | null = null, all: Choice[] = [], marked = 0, last: Choice | undefined, buttons: HTMLElement[] = [], placed = '';
  layer.el.append(strip);

  const asked = () => ({ view: desk.middle(), robots: editing.robots() });
  const would = (c: Choice) => followed(site.plant.layout, open!.end.id, open!.end.port, c, asked());
  const mark = (i: number, show = true) => {
    marked = (i + all.length) % all.length;
    buttons.forEach((b, k) => b.classList.toggle('on', k === marked));
    buttons[marked].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (show) editing.show(would(all[marked]).site as Site);
  };
  const close = () => {
    if (!open) return;
    [open, all, buttons] = [null, [], []];
    strip.hidden = true;
    editing.show(null);
  };
  const take = (c: Choice) => {
    const { site: next, id, note } = would(c);
    last = c;
    close();
    if (note) desk.note(note);
    if (!id) return;
    site.change(next);
    site.pick(id);
  };
  const show = (at: Open) => {
    close();
    const { title, all: found, likely } = followers(site.plant.layout, at.end.id, at.end.port, last);
    if (!found.length) return;
    [open, all, placed] = [at, found, ''];
    let still = true;
    buttons = found.map((c, i) => h('button', {
      role: 'menuitem', tabindex: -1, onclick: () => take(c),
      // It may open under a mouse that rests, and that says nothing.
      onpointermove(e: PointerEvent) {
        if (e.pointerType !== 'mouse' || (!e.movementX && !e.movementY) || (marked === i && !still)) return;
        still = false;
        mark(i);
      },
    }, itemArt(artOf(c)), h('span', {}, c.label)));
    replace(strip, h('h4', {}, title), h('div', {}, ...buttons));
    strip.hidden = false;
    makeRoom();
    mark(likely, false);
  };

  const refresh = () => {
    ends = store.state.mode === 'stage' ? opensOn(site.plant.layout, store.state.picked) : [];
    const still = open && ends.find((e) => e.end.id === open!.end.id && e.end.port === open!.end.port);
    if (still) open = still;
    else close();
    while (pluses.length < ends.length) {
      const i = pluses.length, plus = h('button.site-plus', { hidden: true, tabindex: -1, onclick: () => (open && open === ends[i] ? close() : ends[i] && show(ends[i])) }, icon(SIGN.plus));
      pluses.push(plus);
      layer.el.append(plus);
    }
    pluses.forEach((p, i) => {
      const what = ends[i]?.end.way === 'in' ? 'What comes before?' : 'What comes next?';
      p.title = `${what}  ( Enter )`;
      p.setAttribute('aria-label', what);
    });
  };
  store.on(['mode', 'picked', 'site'], refresh);
  refresh();

  const inHand: Record<string, () => void> = {
    Escape: close,
    Enter: () => take(all[marked]),
    ArrowRight: () => mark(marked + 1),
    ArrowLeft: () => mark(marked - 1),
    ArrowDown: () => mark(Math.min(marked + 5, all.length - 1)),
    ArrowUp: () => mark(Math.max(marked - 5, 0)),
  };
  // Before the keys of the stage: while the strip is open these are its own.
  addEventListener('keydown', (e) => {
    if (store.state.mode !== 'stage' || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea, select, button')) return;
    const act = open ? inHand[e.key] : e.key === 'Enter' && ends.length && !editing.now.doing ? () => { show(ends[0]); if (open) mark(marked); } : undefined;
    if (!act) return;
    act();
    e.preventDefault();
    e.stopImmediatePropagation();
  }, { capture: true });
  addEventListener('pointerdown', (e) => open && !(e.target as Element).closest?.('.site-next, .site-plus') && close(), { capture: true });

  /** Beside the "+", on the side of the line with more room, and all of it on the stage. */
  const beside = (plus: Px, way: Px): Px => {
    const [w, tall] = [strip.offsetWidth, strip.offsetHeight], off = (Math.abs(way.y) * w + Math.abs(way.x) * tall) / 2 + ASIDE;
    const spots = [1, -1].map((s) => {
      const x = plus.x - s * way.y * off - w / 2, y = plus.y + s * way.x * off - tall / 2, at = { x: clamp(x, SIDE, layer.wide - w - SIDE), y: clamp(y, TOP, layer.high - tall - FOOT) };
      return { at, moved: Math.hypot(at.x - x, at.y - y) };
    });
    return spots[0].moved <= spots[1].moved + 1 ? spots[0].at : spots[1].at;
  };

  return () => {
    const away = !!editing.now.doing;
    pluses.forEach((plus, i) => {
      const at = away || !ends[i] ? null : layer.on(ends[i].at), way = at && wayTo(at, layer.on(ends[i].toward)), there = at && { x: at.x + way!.x * BEYOND, y: at.y + way!.y * BEYOND };
      layer.put(plus, there);
      const on = !!open && open === ends[i];
      plus.classList.toggle('on', on);
      if (!on || !there) return;
      // It stays where it opened while only little moves, so that nobody misses what they aim at.
      const near = `${Math.round(there.x / 40)} ${Math.round(there.y / 40)} ${layer.wide} ${layer.high}`;
      if (near === placed) return;
      placed = near;
      const spot = beside(there, way!);
      strip.style.translate = `${spot.x.toFixed(0)}px ${spot.y.toFixed(0)}px`;
    });
  };
}
