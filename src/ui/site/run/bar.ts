/** The dock bar of the Stage mode: pause and run, start over, how fast its time goes by, the view from above, and how much it makes. */
import type { StudioState } from '../../../app/state/types';
import { h } from '../../dom/h';
import { reveal } from '../../shell/reveal';
import { icon } from '../../widgets/icons';
import { segmented } from '../../widgets/segmented';
import type { Desk } from '../desk';
import { hide, say } from './row';
import { rateOf } from './steady';

/** The switch between looking straight down and the view before that. */
export interface Above {
  readonly above: boolean;
  onAbove(fn: (above: boolean) => void): void;
  lookDown(): void;
}

export interface Runs extends Pick<Desk, 'store' | 'site' | 'robots'> {
  camera: Above;
}

const PACES: readonly [pace: string, title: string][] = [['1', 'As it is'], ['2', 'Twice as fast'], ['5', 'Five times as fast'], ['10', 'Ten times as fast']];
const PLAN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 10.5h6.5V4M20 13.5h-6V20"/></svg>';

export function mountSiteBar(stack: HTMLElement, { store, site, robots, camera }: Runs): void {
  const { tally } = site.plant, sign = h('i'), word = h('span'), count = h('b');
  const run = h('button.tb.site-run', { onclick: () => store.set({ surroundings: { ...store.state.surroundings, motion: !store.state.surroundings.motion } }) }, sign, word);
  const again = h('button.tb', { title: 'Take all parts off and count from zero', onclick: () => (site.plant.restart(), robots.restart()) }, 'Start over');
  const pace = segmented(PACES.map(([v]): [string, string] => [v, `${v}×`]), '1', (v) => store.set({ sitePace: Number(v) }));
  const above = h('button.tb.site-above', { title: 'Look straight down  ( T )', 'aria-label': 'From above', onclick: () => camera.lookDown() }, icon(PLAN), h('span', {}, 'From above'));
  const rate = h('button.tb.ghost.site-rate', { title: 'Show how it runs', onclick: () => reveal('analysis') }, count, 'an hour ›'), idle = h('span.mu.bar-note', {}, 'Nothing to run yet.');
  const bar = h('div.toolbar.mode-bar.site-bar', {}, h('span.cap', {}, 'Stage'), run, again, pace.el, above, idle, rate);
  pace.el.querySelectorAll('button').forEach((b, i) => (b.title = PACES[i][1]));
  stack.append(bar);

  const render = ({ mode, surroundings: { motion }, sitePace }: StudioState) => {
    bar.style.display = mode === 'stage' ? '' : 'none';
    say(sign, motion ? '❚❚' : '▶');
    say(word, motion ? 'Pause' : 'Run');
    run.classList.toggle('primary', !motion);
    run.title = motion ? 'Stop the whole stage  ( Space )' : 'Let it run  ( Space )';
    run.setAttribute('aria-label', motion ? 'Pause' : 'Run');
    pace.set(String(sitePace));
  };
  const looks = (on: boolean) => {
    above.classList.toggle('on', on);
    above.setAttribute('aria-pressed', String(on));
  };
  const tick = () => {
    const alive = tally.runs || robots.robots().some(({ key }) => robots.doing(key)?.plays);
    for (const el of [run, again, pace.el, rate]) hide(el, !alive);
    hide(idle, alive);
    say(count, String(rateOf(tally)));
  };
  store.on(['mode', 'surroundings', 'sitePace'], render);
  camera.onAbove(looks);
  site.watch(tick, 4);
  render(store.state);
  looks(camera.above);
  tick();
}
