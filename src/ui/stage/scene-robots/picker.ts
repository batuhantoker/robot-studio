/** Adding a robot: a search over the library, and why the last one could not join. */
import type { Store } from '../../../app/state/store';
import type { StudioState } from '../../../app/state/types';
import { h, replace } from '../../dom/h';
import { robotRow } from '../../library/robot-row';
import type { SceneControls } from './controls';

export function robotPicker(store: Store<StudioState>, scene: SceneControls) {
  const picker = h('div.scene-picker', { hidden: true });
  const addButton = h('button.tb', {}, '+ Add robot');
  const search = h('input.text.search', { placeholder: 'Search robots…', spellcheck: false });
  const refusal = h('p.note.accent', { hidden: true });
  const results = h('div.robot-list.scene-results');
  picker.append(search, refusal, results);
  const add = async (id: string) => {
    if (scene.robots().length >= scene.cap()) return;
    refusal.hidden = true;
    const why = await scene.add(id);
    if (why) {
      refusal.textContent = why;
      refusal.hidden = false;
      return;
    }
    picker.hidden = true;
    search.value = '';
  };
  const render = () => {
    const q = search.value.trim().toLowerCase();
    const full = scene.robots().length >= scene.cap();
    const shown = store.state.library.filter((e) => !q || `${e.title} ${e.maker} ${e.category} ${e.tags.join(' ')}`.toLowerCase().includes(q)).slice(0, 60);
    replace(results, full ? h('p.note', {}, `The page holds up to ${scene.cap()} robots at once; remove one to add another.`) : null,
      ...shown.map((e) => {
        const row = robotRow(e, false, () => void add(e.id));
        row.classList.toggle('off', full);
        return row;
      }));
  };
  search.addEventListener('input', render);
  addButton.addEventListener('click', () => {
    picker.hidden = !picker.hidden;
    refusal.hidden = true;
    if (!picker.hidden) {
      render();
      search.focus();
    }
  });
  return { el: picker, addButton, render };
}
