/** Who has the robot in control: its work on the stage, in whatever mode it is looked at, or the user, and the way from one to the other. */
import { sendsBack, takesOver } from '../../app/site/work/duty';
import { h } from '../dom/h';
import type { Desk } from './desk';
import { hide, say } from './run/row';
import { dotOf } from './says';

export function mountDuty(stack: HTMLElement, { store, site }: Pick<Desk, 'store' | 'site'>): void {
  const { team } = site.plant;
  const dot = h('i'), who = h('b'), does = h('span');
  const take = h('button.tb', { title: 'It stops as it is and is yours to steer. It keeps what it holds.', onclick: () => takesOver(store) }, 'Take over');
  const run = h('button.tb.primary', { title: 'Let the stage run', onclick: () => store.set({ surroundings: { ...store.state.surroundings, motion: true } }) }, 'Run');
  const back = h('button.tb.primary', { title: 'It goes on with its work, from where it is', onclick: () => sendsBack(store) }, 'Back to work');
  const line = h('div.toolbar.site-duty', { role: 'group', 'aria-label': 'Who steers the robot' }, dot, h('p', {}, who, ' ', does), run, take, back);
  stack.append(line);

  const look = () => {
    const { duty, mode, activeKey, stopped, surroundings: { motion } } = store.state, isLed = duty === 'off';
    hide(line, !duty || (mode === 'stage' && !isLed));
    if (line.hidden) return;
    const told = team.says(activeKey), holds = !!team.worker(activeKey)?.held;
    dot.className = dotOf(isLed || !motion ? 'off' : told?.state);
    say(who, isLed ? 'In your hands' : 'At work');
    say(does, isLed ? (stopped?.thing ? `Stopped short of ${stopped.contact.b}` : holds ? 'It keeps what it holds' : 'Its work waits') : motion ? told?.text ?? '' : 'The stage is paused');
    hide(run, isLed || motion);
    // There is nothing to steer it with.
    hide(take, isLed || mode === 'workspace');
    hide(back, !isLed);
  };
  store.on(['duty', 'mode', 'activeKey', 'stopped', 'surroundings'], look);
  site.watch(look, 4);
  look();
}
