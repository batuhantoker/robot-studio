/** Actions on the active robot: build with it, export, duplicate, delete, or make an editable CAD twin. */
import { roleOf } from '../../app/library/builder/parts';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h, replace } from '../dom/h';
import type { LibraryActions } from '../library/panel';

export function mountRobotActions(el: HTMLElement, store: Store<StudioState>, actions: LibraryActions): void {
  const body = h('div.row'), section = h('div.section', {}, h('header', {}, h('span.cap', {}, 'This robot')), body);
  el.append(section);
  const render = (s: StudioState) => {
    const e = s.library.find((x) => x.id === s.activeId), id = e?.catalogId, role = id ? roleOf(id) : null;
    // One built from parts has its own panel.
    section.hidden = !!e?.build;
    replace(body,
      role ? h('button.tb.primary', { onclick: () => actions.build(id), title: 'A new robot from this one and another of the library' }, role === 'base' ? 'Put an arm on it' : 'Put it on a base') : null,
      e?.group === 'cad' ? h(role ? 'button.tb' : 'button.tb.primary', { onclick: actions.makeEditable, title: 'An editable kinematic twin that keeps these CAD meshes' }, 'Make editable') : null,
      e?.spec ? h('button.tb', { onclick: actions.duplicate }, 'Duplicate') : null,
      e?.spec ? h('button.tb', { onclick: actions.exportPython }, 'Python JSON') : null,
      e?.spec ? h('button.tb', { onclick: actions.exportStudio }, 'Studio JSON') : null,
      e?.spec ? h('button.tb', { onclick: actions.exportMjcf }, 'MJCF') : null,
      e?.group === 'mine' ? h('button.tb', { onclick: actions.remove }, 'Delete') : null);
  };
  store.on(['activeId', 'library'], render);
  render(store.state);
}
