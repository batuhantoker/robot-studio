/** The name of the stage, typed over in place, the way to the user's other stages, which take the place of the rest of the tab while they are `open`, and a link to share. */
import { LIMITS } from '../../../core/site/saved';
import { SHARE } from '../../builder/parts/icons';
import { h } from '../../dom/h';
import { ICON, icon } from '../../widgets/icons';
import type { Ready } from '../add/ready';
import type { Desk } from '../desk';
import { stagesPane } from './pane';

const COPIED_MS = 2000;

function nameField({ store, site }: Desk): HTMLInputElement {
  let typed = false;
  const field = h('input', { spellcheck: false, autocomplete: 'off', maxLength: LIMITS.name, 'aria-label': 'Name of this stage' });
  const render = () => {
    const { name } = store.state.site;
    field.title = `${name}. Click to give it another name.`;
    if (!typed && field.value !== name) field.value = name;
  };
  const settle = (keep: boolean) => {
    const { site: now } = store.state, name = field.value.trim(), changes = typed && keep && name && name !== now.name;
    typed = false;
    if (changes) site.change({ ...now, name });
    render();
  };
  field.addEventListener('input', () => (typed = true));
  field.addEventListener('blur', () => document.hasFocus() && settle(true));
  field.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key !== 'Enter' && e.key !== 'Escape') return;
    settle(e.key === 'Enter');
    field.blur();
  });
  store.on(['site'], render);
  render();
  return field;
}

function shareButton({ store, share }: Desk): HTMLButtonElement {
  let timer = 0;
  const label = h('span', { 'aria-live': 'polite' }, 'Share');
  const say = (copied: boolean) => {
    button.classList.toggle('done', copied);
    label.textContent = copied ? 'Copied' : 'Share';
  };
  const button = h('button.tb.built-share', {
    async onclick(e: MouseEvent) {
      if (e.detail > 1 || !(await share())) return;
      say(true);
      clearTimeout(timer);
      timer = window.setTimeout(say, COPIED_MS, false);
    },
  }, icon(SHARE), label);
  const update = () => {
    button.disabled = !store.state.site.items.length;
    button.title = button.disabled ? 'Nothing to share yet' : 'Copy a link to this stage';
  };
  store.on(['site'], update);
  update();
  return button;
}

/** Says once for every stage that the browser has no room for it. */
function tellWithoutRoom({ store, site, note, share }: Desk): void {
  let told = '';
  site.watch(() => {
    const { id, items } = store.state.site;
    if (site.kept || !items.length) told = '';
    else if (told !== id) {
      told = id;
      note('This browser has no room left to save stages, so this one is gone when you close the page.', { label: 'Copy a link', run: () => void share('Copied.') });
    }
  });
}

export function stagesHead(desk: Desk, open: (open: boolean) => void, ready: readonly Ready[] = []): HTMLElement {
  const others = h('button.icon-btn', { title: 'Your stages', 'aria-label': 'Your stages', onclick: (e: MouseEvent) => show(true, !e.detail) }, icon(ICON.chevron));
  const head = h('div.site-head', {}, h('span.site-name', {}, nameField(desk), others), shareButton(desk));
  const pane = stagesPane(desk, (byKey) => show(false, byKey), ready);
  const show = (on: boolean, byKey: boolean) => {
    head.hidden = on;
    pane.el.hidden = !on;
    open(on);
    if (on) pane.show(byKey);
    else if (byKey) others.focus();
  };
  tellWithoutRoom(desk);
  return h('div.site-own', {}, head, pane.el);
}
