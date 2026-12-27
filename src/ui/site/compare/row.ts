/** An arm in the comparison: what the stage makes with it and what it costs, and once it is opened why, and its parts. */
import type { Listed } from '../../../app/site/compare/comparison';
import { type Able, isAble } from '../../../app/site/compare/tried';
import { unfenced } from '../../../core/cost/robot';
import { h, replace } from '../../dom/h';
import { hide, say } from '../run/row';
import { partsList } from './parts';
import { toldOf } from './words';

export interface Seen {
  /** It has the job now. */
  here: boolean;
  /** It stands there where it did best. */
  there: boolean;
  /** The one to take. */
  best: boolean;
  /** What the quickest of them makes. */
  most: number;
  /** The stage isn't the one any more that it was tried on. */
  stale: boolean;
  open: boolean;
}

export interface ArmRow {
  el: HTMLElement;
  show(its: Listed, seen: Seen): void;
}

export function armRow(does: { open(): void; put(its: Able): void; again(): void }): ArmRow {
  const name = h('b'), tag = h('i.chip'), makes = h('i'), says = h('span'), bar = h('i'), share = h('span.site-share', {}, bar), more = h('div.site-arm-more'), about = h('p'), fence = h('p.note'), list = h('div');
  const head = h('button.site-flow', { 'aria-expanded': 'false', onclick: does.open }, h('span', {}, name, tag, makes), h('span.site-state', {}, says), share);
  let done: Able | null = null;
  const act = h('button.tb', { onclick: () => (done ? does.put(done) : does.again()) }), el = h('div.site-arm', {}, head, more);
  more.append(about, list, fence, act);
  return {
    el,
    show(its, { here, there, best, most, stale, open }) {
      const { goes } = its, told = toldOf(its), able = typeof goes === 'object' && 'arm' in goes && isAble(goes) ? goes : null, fails = typeof goes === 'object' && 'fails' in goes;
      say(name, its.title);
      say(makes, told.makes);
      say(says, told.says);
      say(tag, best ? 'Best choice' : 'Here now');
      hide(tag, !best && !here);
      tag.classList.toggle('accent', best);
      el.className = `site-arm ${told.look}${best ? ' best' : ''}${open ? ' open' : ''}`;
      hide(share, !able);
      if (able) bar.style.width = `${(100 * able.rate) / most}%`;
      // Only what has more to tell opens.
      head.disabled = !able && !fails;
      head.setAttribute('aria-expanded', String(open));
      hide(more, !open || head.disabled);
      if (able && able !== done) {
        say(about, `${able.verdict} The robot is at work ${Math.round(100 * able.works)}% of the time.`);
        say(fence, unfenced(able.arm));
        replace(list, partsList(able.parts));
      }
      done = able;
      hide(about, !able);
      hide(fence, !able || !fence.textContent);
      hide(list, !able);
      say(act, fails ? 'Try again' : there ? 'It stands there now' : here ? 'Move it there' : 'Put it there');
      act.disabled = there;
      hide(act, !fails && stale);
    },
  };
}
