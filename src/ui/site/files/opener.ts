/** Opens a file from the disk, and lists what is wrong with one that can't be. */
import { h, replace } from '../../dom/h';
import { ICON, icon } from '../../widgets/icons';

/** More than these help nobody at once. */
const MOST = 6;

export interface Opener {
  /** The button, and what the browser asks for the file with. */
  els: HTMLElement[];
  /** What is wrong, hidden while nothing is. */
  told: HTMLElement;
  clear(): void;
}

/** `read` gives back a sentence for each thing that is wrong with the file, or none once it is open. */
export function opener(label: string, title: string, read: (file: File) => Promise<readonly string[]>): Opener {
  const told = h('div.site-wrong', { hidden: true, role: 'alert' }), clear = () => void (told.hidden = true);
  const tell = (name: string, wrong: readonly string[]) => {
    const more = wrong.length - MOST;
    replace(told,
      h('div', {}, h('b', {}, `${name} can’t be opened`), h('button.icon-btn', { title: 'Close', 'aria-label': 'Close', onclick: clear }, icon(ICON.close))),
      ...wrong.slice(0, MOST).map((w) => h('p', {}, w)), more > 0 && h('p', {}, `And ${more} more.`));
    told.hidden = !wrong.length;
  };
  const input = h('input', {
    type: 'file', accept: '.json,application/json', hidden: true,
    async onchange() {
      const [file] = input.files ?? [];
      // So that the same one can be chosen again once it was changed.
      input.value = '';
      clear();
      if (file) tell(file.name, await read(file));
    },
  });
  return { els: [h('button.tb', { title, onclick: () => input.click() }, label), input], told, clear };
}
