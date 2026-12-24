/** The studio frame: top bar, robot library/builder, viewport with HUD, analysis panel. */
import { h } from '../dom/h';

const FAILED_MS = 8000;

export interface Layout {
  topbar: HTMLElement;
  left: HTMLElement;
  stage: HTMLElement;
  hudTop: HTMLElement;
  /** The contextual dock: the current mode's bar, centred at the bottom of the stage. */
  hudBottom: HTMLElement;
  /** Top-right buttons over the stage (robots, view, surroundings); their popovers open beneath. */
  tools: HTMLElement;
  right: HTMLElement;
  /** The graphs drawer, along the bottom of the stage. */
  graphs: HTMLElement;
  /** What is loading, or for a moment what has `failed` to. */
  setLoading(text: string | null, failed?: boolean): void;
}

export function createLayout(root: HTMLElement): Layout {
  const topbar = h('header.topbar');
  const left = h('aside.side.left');
  const right = h('aside.side.right');
  const graphs = h('section.graphs', { hidden: true, 'aria-label': 'Graphs' });
  const failure = h('div.load-failed', { role: 'alert', hidden: true });
  const hudTop = h('div.hud.top', {}, failure);
  const hudBottom = h('div.hud.bottom');
  const tools = h('div.stage-tools');
  const label = h('span');
  const loading = h('div.loading', { style: 'display:none' }, h('div.loading-card', {}, h('i.spinner'), label));
  const stage = h('main.stagewrap', {}, hudTop, hudBottom, tools, loading);
  root.append(h('div.studio', {}, topbar, left, stage, graphs, right));
  let timer = 0;
  return {
    topbar, left, stage, hudTop, hudBottom, tools, right, graphs,
    setLoading(text, failed) {
      if (failed) {
        failure.textContent = text;
        failure.hidden = false;
        clearTimeout(timer);
        timer = window.setTimeout(() => (failure.hidden = true), FAILED_MS);
        return;
      }
      loading.style.display = text ? 'grid' : 'none';
      label.textContent = text ?? '';
    },
  };
}
