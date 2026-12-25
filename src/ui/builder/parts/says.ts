/** What is wrong with a built robot, or worth knowing: the worst in three lines, all of it on a click. */
import type { Finding } from '../../../core/build/checks/types';
import { h, replace } from '../../dom/h';
import { ICON, icon } from '../../widgets/icons';

const fine = (stops: boolean) => `Nothing is too heavy, and it stays upright with the arm stretched out${stops ? ', even in a hard stop' : ''}.`;

const line = ({ level, text }: { level: string; text: string }) => h('span.built-says-line', { dataset: { level } }, h('i'), h('span', {}, text));

/** `stops` when a hard stop was looked at too. */
export function says(): { el: HTMLElement; update(findings: Finding[], stops: boolean): void } {
  const lines = h('span.built-says-lines'), count = h('small'), more = h('span.built-says-more', {}, count, icon(ICON.chevron));
  const el = h('button.built-says', { onclick: () => show(!open), 'aria-live': 'polite' }, lines, more);
  let open = false, shown = '', now: Finding[] = [];
  const show = (all: boolean) => {
    open = all && now.length > 0;
    replace(lines, ...(now.length ? (open ? now : now.slice(0, 1)) : [{ level: 'ok', text: shown }]).map(line));
    count.textContent = now.length > 1 && !open ? `+${now.length - 1}` : '';
    el.title = open || now.length < 2 ? '' : `${now.length - 1} more to know`;
    el.classList.toggle('open', open);
    el.dataset.level = now[0]?.level ?? 'ok';
    el.disabled = !now.length;
    el.setAttribute('aria-expanded', String(open));
  };
  return {
    el,
    update(findings, stops) {
      const text = findings.map((f) => f.text).join('\n') || fine(stops);
      if (text === shown) return;
      shown = text;
      now = findings;
      show(open);
    },
  };
}
