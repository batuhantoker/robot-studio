/** Copies a link to the stage. Where the clipboard is off limits, the link shows, to be copied by hand. */
import { h } from '../dom/h';
import type { Say } from '../widgets/note';

/** Some programs cut a longer one short (characters). */
const LONG = 8000;

export interface StageLink {
  link: string;
  /** What the robots are called that aren't in it. */
  without: readonly string[];
}

/** What there is to say about a link that is copied, or has to be; nothing about a copied one that is as usual. */
export function about({ link, without }: StageLink, copied: boolean): string {
  const left = without.length > 0 && `without ${new Intl.ListFormat('en-GB').format(without)}, which ${without.length > 1 ? 'are' : 'is'} only in this browser.`;
  const long = link.length > LONG && `The link has ${link.length.toLocaleString('en')} characters, and some programs cut such long links short.`;
  const lines = copied ? [left ? `Copied ${left}` : long && 'Copied.', long] : ['The browser won’t copy the link, so copy it by hand.', left && `It comes ${left}`, long];
  return lines.filter(Boolean).join(' ');
}

/** Safari lets a click write only what was begun during the click, so the link is promised before it is made. */
async function copy(link: Promise<string>): Promise<boolean> {
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': link.then((text) => new Blob([text], { type: 'text/plain' })) })]);
    return true;
  } catch {
    // Older browsers take nothing but text.
    return navigator.clipboard ? navigator.clipboard.writeText(await link).then(() => true, () => false) : false;
  }
}

/** `make` gives the link, or null while there is nothing to share. */
export function sharing(say: Say, make: () => Promise<StageLink> | null): (done?: string) => Promise<boolean> {
  const words = h('p'), close = () => byHand.close();
  // The browser takes the text only after this event.
  const field = h('input.text', { readOnly: true, 'aria-label': 'Link to this stage', onfocus: () => field.select(), oncopy: () => setTimeout(close) });
  // Above everything, as a phone's sheet covers the foot of the stage.
  const byHand = h('dialog.stage-link', {}, words, h('div', {}, field, h('button.tb', { onclick: close }, 'Close')));
  document.body.append(byHand);
  return async (done = '') => {
    const making = make();
    if (!making) {
      say('Nothing to share yet.');
      return false;
    }
    try {
      const copied = await copy(making.then((m) => m.link)), made = await making, text = about(made, copied);
      if (copied && (text || done)) say(text || done);
      if (copied) return true;
      words.textContent = text;
      field.value = made.link;
      byHand.showModal();
    } catch {
      say('This browser can’t make a link to a stage.');
    }
    return false;
  };
}
