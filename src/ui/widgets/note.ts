/** A line that is there for a few seconds, with one thing that can be done about it. */
import { h } from '../dom/h';

const SHOWN_MS = 9000;

export interface Act {
  label: string;
  run(): void;
}

/** Without words it goes away. */
export type Say = (text: string, act?: Act) => void;

export function noteLine(host: HTMLElement, cls: string): Say {
  const said = h('span'), button = h('button'), el = h('div', { class: cls, role: 'status', hidden: true }, said, button);
  let timer = 0;
  // Not from under a hand that is on its way to the button.
  const end = () => {
    if (el.matches(':hover, :focus-within')) timer = window.setTimeout(end, 1000);
    else el.hidden = true;
  };
  host.append(el);
  return (text, act) => {
    said.textContent = text;
    button.hidden = !act;
    button.textContent = act?.label ?? '';
    button.onclick = () => {
      el.hidden = true;
      act?.run();
    };
    el.hidden = !text;
    clearTimeout(timer);
    timer = window.setTimeout(end, SHOWN_MS);
  };
}
