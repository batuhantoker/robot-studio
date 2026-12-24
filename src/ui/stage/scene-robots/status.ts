/** What the robots are doing: a word on each row, one button that runs them all, and a note on what they touch. */
import type { Store } from '../../../app/state/store';
import type { StudioState } from '../../../app/state/types';
import { h, replace } from '../../dom/h';
import { type SceneControls, activeKey } from './controls';

/** "A ↔ B, A ↔ C" in boxes, so that a line breaks between pairs first, then between the two of a pair. */
const boxes = (text: string, by = ', '): (Node | string)[] => text.split(by).flatMap((t, i, all) => {
  const part = i < all.length - 1 ? t + by.trimEnd() : t;
  return [i ? ' ' : '', h('span', {}, ...(by === ', ' ? boxes(part, ' ↔ ') : [part]))];
});

/** `button` opens the panel, and shows from outside that something is wrong. */
export function stageStatus(button: HTMLElement, store: Store<StudioState>, scene: SceneControls, rows: Map<string, { status: HTMLElement }>) {
  const play = h('button.tb.scene-play', { onclick: () => store.set({ playing: !store.state.playing }) });
  const run = h('div.row.scene-run', { hidden: true }, play,
    h('button.tb', { title: 'Every robot back to the beginning', onclick: () => scene.restart() }, 'Restart'));
  const note = h('p.note.scene-note', { role: 'status' });
  let said = '';
  const render = () => {
    const { playing, touching, unchecked } = store.state, active = activeKey(scene);
    let any = false;
    for (const [key, { status }] of rows) {
      const doing = scene.doing(key), plays = !!doing?.plays;
      any ||= plays;
      status.className = plays ? `plays ${playing ? 'on' : ''}` : '';
      status.textContent = [key === active && 'In control', doing?.label ?? 'Holding still', plays && !playing && 'paused'].filter(Boolean).join(' · ');
    }
    run.hidden = rows.size < 2 || !any;
    play.textContent = playing ? '❚❚ Pause' : '▶ Play';
    play.title = playing ? 'Pause every robot' : 'Run every robot; they stop before they touch';
    play.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    play.classList.toggle('on', playing);
    const stop = scene.stopped();
    const [what, who, fix] = rows.size < 2 ? [] : stop ? ['Stopped at contact', stop.contact, stop.pair ? 'Move one, or change its path.' : 'Change its path.']
      : touching ? ['Touching', touching, 'Move them apart, or change a pose.']
        : unchecked ? ['Not checked', 'contact between robots', 'They may pass through each other. Remove one, or reload the page.'] : [];
    const problem = what ? `${what}: ${who}. ${fix}` : '';
    // Only on a change, or a screen reader says it again.
    if (problem === said) return;
    said = problem;
    replace(note, ...(what ? [`${what}: `, ...boxes(`${who}.`), ' ', h('span.scene-fix', {}, fix)] : []));
    button.classList.toggle('dirty', !!what);
    button.title = problem || 'On stage';
  };
  return { run, note, render };
}
