/** The first of the settings, wider than the rest: the stage the user has built, or the way to begin one. */
import type { StudioState } from '../../app/state/types';
import { CHECK } from '../builder/parts/icons';
import { h, replace } from '../dom/h';
import { drawn } from '../site/icons';
import { planOf } from '../site/stages/plan';
import { icon } from '../widgets/icons';

const NONE = '<svg class="site-plan" viewBox="0 0 76 52" fill="none" stroke="#6b7480" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 41V22l18-9 18 9v19M16 41h44"/><path d="M38 24v11M32.5 29.5h11"/></svg>';

/** What it says, and whether it is what is shown. */
export function toldOf({ site: { name, items }, surroundings: { environment } }: Pick<StudioState, 'site' | 'surroundings'>): { name: string; more: string; title: string; there: boolean; on: boolean } {
  if (!items.length) return { name: 'Build your own', more: 'Belts, machines, people', title: 'Build the place your robots work in', there: false, on: false };
  const on = environment === 'built';
  return { name, more: 'Your stage', title: on ? 'Change it' : `Show ${name}`, there: true, on };
}

/** `show` brings it back in the place of another setting, `build` opens the Stage mode. */
export function ownStage(show: () => void, build: () => void): { el: HTMLElement; render(s: StudioState): void } {
  const el = h('div.site-stage.own-stage');
  return {
    el,
    render(s) {
      const { name, more, title, there, on } = toldOf(s);
      el.classList.toggle('on', on);
      replace(el, icon(CHECK, 'ico built-check'), drawn(there ? planOf(s.site) : NONE),
        h('b', {}, h('button.site-open', { title, 'aria-current': on && 'true', onclick: there && !on ? show : build }, name)),
        h('small', {}, more), there && h('span.row', {}, h('button.tb', { title: 'Open it to build on', onclick: build }, 'Change')));
    },
  };
}
