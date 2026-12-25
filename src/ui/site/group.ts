/** A titled group in the Stage tab that folds, with the mouse as every section does, and with the keyboard. */
import { h } from '../dom/h';

export const group = (title: string, ...children: HTMLElement[]): HTMLElement =>
  // Named for the tab first: a fold is remembered by it, and the Build tab may have a section of the same title.
  h('div.site-group.section', {}, h('header', {}, h('button.cap', { title: 'Show or hide these', 'aria-expanded': 'true' }, title)), ...children);
