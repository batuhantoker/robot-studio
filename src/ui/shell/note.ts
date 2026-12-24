/** A line that is there for a few seconds, with one thing that can be done about it. */
import { h } from '../dom/h';

const SHOWN_MS = 9000;

export interface Act {
  label: string;
  run(): void;
}

export type Say = (text: string, act?: Act) => void;

export function noteLine(host: HTMLElement, cls: string): Say {
  const said = h('span'), button = h('button'), el = h('div', { class: cls, role: 'status', hidden: true }, said, button);
  let timer = 0;
  host.append(el);
  return (text, act) => {
    said.textContent = text;
    button.hidden = !act;
    button.textContent = act?.label ?? '';
    button.onclick = () => {
      el.hidden = true;
      act?.run();
    };
    el.hidden = false;
    clearTimeout(timer);
    timer = window.setTimeout(() => (el.hidden = true), SHOWN_MS);
  };
}
