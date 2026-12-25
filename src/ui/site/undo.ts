/** Undo and redo of what is built, first among the tools over the stage. */
import type { SiteController } from '../../app/controller/site/controller';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import { h } from '../dom/h';
import { icon } from '../shell/icons';
import { shortcut } from '../shell/shortcut';
import { SIGN } from './icons/signs';

export function mountUndo(tools: HTMLElement, store: Store<StudioState>, site: SiteController): void {
  const tool = (sign: string, name: string, keys: string, act: () => void) =>
    h('button.stage-gear', { title: `${name}  ( ${shortcut(keys)} )`, 'aria-label': name, onclick: act }, icon(sign));
  const undo = tool(SIGN.undo, 'Undo', '⌘Z', () => site.undo()), redo = tool(SIGN.redo, 'Redo', '⇧⌘Z', () => site.redo());
  // In a box, as the walkthrough takes the first button right among the tools for the gear.
  tools.prepend(h('div.stage-undo', { role: 'group', 'aria-label': 'Undo and redo' }, undo, redo));
  const update = () => {
    undo.disabled = !site.canUndo();
    redo.disabled = !site.canRedo();
  };
  store.on(['site'], update);
  update();
}
