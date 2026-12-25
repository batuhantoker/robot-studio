/** The name of a built robot, to type over, with what can be done with the whole of it. */
import { h } from '../../dom/h';
import { icon } from '../../widgets/icons';
import { COPY, SHARE, TRASH } from './icons';

export interface HeadingActions {
  rename(name: string): void;
  duplicate(): void;
  remove(): void;
  /** The address that opens it. */
  link(): string;
}

const SHOWN_MS = 1800;

/** "Done" stood in the same place a moment ago: the second click of a double one isn't meant for these. */
const single = (act: () => void) => (e: MouseEvent) => e.detail < 2 && act();

export function heading(actions: HeadingActions): { el: HTMLElement; update(name: string): void } {
  let shown = '', timer = 0;
  const name = h('input.built-name', { spellcheck: false, maxLength: 60, 'aria-label': 'Name of this robot' });
  const settle = () => {
    actions.rename(name.value);
    name.value = shown;
  };
  name.addEventListener('change', settle);
  name.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Escape') name.value = shown;
    if (e.key === 'Enter' || e.key === 'Escape') name.blur();
  });

  const label = h('span', {}, 'Share');
  const share = h('button.tb.built-share', { title: 'Copy a link that opens this robot', onclick: () => void copy() }, icon(SHARE), label);
  // Where the clipboard is off limits, the link stands here to be copied by hand.
  const byHand = h('input.text.built-link', { readOnly: true, hidden: true, 'aria-label': 'Link to this robot', onfocus: () => byHand.select() });
  const copy = async () => {
    const link = actions.link();
    try {
      await navigator.clipboard.writeText(link);
      byHand.hidden = true;
      share.classList.add('done');
      label.textContent = 'Copied';
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        share.classList.remove('done');
        label.textContent = 'Share';
      }, SHOWN_MS);
    } catch {
      byHand.value = link;
      byHand.hidden = false;
      byHand.focus();
    }
  };

  const title = h('div.built-title', {}, name, share,
    h('button.icon-btn', { title: 'Duplicate', 'aria-label': 'Duplicate this robot', onclick: single(() => actions.duplicate()) }, icon(COPY)),
    h('button.icon-btn', { title: 'Delete', 'aria-label': 'Delete this robot', onclick: single(() => actions.remove()) }, icon(TRASH)));
  return {
    el: h('div.built-head', {}, title, byHand),
    update: (now) => {
      if (now === shown) return;
      shown = now;
      name.value = now;
      name.title = `${now}. Click to rename.`;
      title.classList.toggle('long', now.length > 16);
      byHand.hidden = true;
    },
  };
}
