/** Says for a few seconds which robot was deleted, with a way back. */
import { h } from '../dom/h';

const SHOWN_MS = 9000;

export function deletedNote(host: HTMLElement): (gone: { title: string; undo(): void }) => void {
  const name = h('span'), back = h('button', {}, 'Undo'), el = h('div.deleted', { role: 'status', hidden: true }, name, back);
  let timer = 0;
  host.append(el);
  return ({ title, undo }) => {
    name.textContent = `${title} is deleted.`;
    back.onclick = () => {
      el.hidden = true;
      undo();
    };
    el.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => (el.hidden = true), SHOWN_MS);
  };
}
