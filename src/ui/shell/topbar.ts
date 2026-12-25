/** Brand and the active robot, the mode switch, the auto tour and the walkthrough. */
import type { Store } from '../../app/state/store';
import type { Mode, StudioState } from '../../app/state/types';
import markUrl from '../brand/mark.svg';
import { h, replace } from '../dom/h';
import { ICON, icon } from '../widgets/icons';
import { AUTHOR, SOURCE } from './credit';
import { modeMenu, modeSwitch } from './modes';
import { reveal } from './reveal';

/** `enabled` greys out modes the loaded robot cannot use (Pilot needs an arm, legs or wheels). */
export function mountTopbar(el: HTMLElement, store: Store<StudioState>, titleOf: () => [string, string], extra: HTMLElement,
  enabled: (m: Mode) => boolean = () => true, onHelp: () => void = () => undefined, graphs: HTMLElement | null = null): void {
  const name = h('b');
  const detail = h('small');
  const title = h('button.robot-title', { title: 'Choose a robot', onclick: () => reveal('robots') }, h('span', {}, name, detail), icon(ICON.chevron, 'ico chev'));
  const toggleTour = () => store.set({ touring: !store.state.touring });
  const tour = h('button.tourchip', { onclick: toggleTour, title: 'A guided tour of the loaded robot' }, h('i.dot'), h('span', {}, 'Auto tour'));
  const help = h('button.icon-btn.help', { onclick: onHelp, title: 'Show me around  ( ? )', 'aria-label': 'Show me around' }, icon(ICON.help));
  const modes = modeSwitch(store);
  const phoneTour = h('button.tb', { onclick: toggleTour });
  const menu = modeMenu(store, [phoneTour, h('button.tb', { onclick: onHelp }, icon(ICON.help), 'Show me around')]);
  el.append(
    h('div.top-left', {},
      h('a.brand', { href: SOURCE, target: '_blank', rel: 'noopener', title: `Robot Studio by ${AUTHOR} · source on GitHub` },
        h('img', { src: markUrl, alt: '' }), h('span', {}, 'Robot Studio', h('small', {}, `by ${AUTHOR}`))),
      title, extra),
    modes.el,
    h('div.top-right', {}, menu.button, graphs, tour, help),
    menu.el);
  const render = () => {
    const [n, d] = titleOf();
    name.textContent = n;
    replace(detail, d);
    modes.render(enabled);
    menu.render(enabled);
    tour.classList.toggle('on', store.state.touring);
    phoneTour.textContent = store.state.touring ? 'Stop tour' : 'Auto tour';
  };
  store.on(['activeId', 'mode', 'touring', 'loading', 'draft', 'sessionVersion', 'library'], render);
  render();
}
