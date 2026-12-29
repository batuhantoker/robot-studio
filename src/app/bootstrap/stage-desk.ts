/** The Stage tab, and all there is over the stage while it is built, with what does the work behind them. */
import type { Layout } from '../../ui/shell/layout';
import { mountChosenBar } from '../../ui/site/chosen/bar';
import type { Desk } from '../../ui/site/desk';
import { mountDuty } from '../../ui/site/duty';
import { mountOver } from '../../ui/site/over/over';
import { mountSitePanel } from '../../ui/site/panel';
import { actsOn } from '../../ui/site/picked/acts';
import { mountProblems } from '../../ui/site/problems/line';
import { sharing } from '../../ui/site/share';
import { mountVoice } from '../../ui/site/voice';
import type { SceneControls } from '../../ui/stage/scene-robots/controls';
import { noteLine } from '../../ui/widgets/note';
import { catalog } from '../library/catalog';
import type { Trials } from '../site/compare/trials';
import { bindSiteClipboard } from '../site/edit/clipboard';
import { bindSiteKeys } from '../site/edit/keys';
import { linkTo } from '../site/link/sharing';
import { bindSiteViews, seeThings, seeWork, viewCentre, viewThings } from '../site/place';
import { stopped } from '../site/problems/stopped';
import { Touching } from '../site/problems/touching';
import { Wrong } from '../site/problems/wrong';
import { bindArrival, startSite } from '../site/start';
import type { Studio } from '../studio/studio';

/** Has the keys of the stage while it has the focus. */
function focusable(canvas: HTMLCanvasElement): HTMLCanvasElement {
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'application');
  canvas.setAttribute('aria-label', 'The stage. Arrow keys move what is selected.');
  return canvas;
}

export function mountStageDesk(layout: Layout, tab: HTMLElement, stack: HTMLElement, studio: Studio, robots: SceneControls, trials: Trials): Desk {
  const { store, site, editing, viewport } = studio, note = noteLine(layout.hudBottom, 'deleted stage-note'), touching = new Touching(studio);
  const desk: Desk = {
    store, site, editing, robots, trials, note,
    start: (next) => startSite(studio, next),
    add: (kind, set) => {
      const more = site.add(kind, viewCentre(studio), set);
      if (more) note(more);
    },
    carry: (kind) => editing.carry(kind),
    choose: (fits, then) => editing.choose(fits, then),
    point: (id) => editing.point(0, 0, id),
    blame: (ids) => viewport.site.blame(ids.flatMap((id) => (store.state.picked.includes(id) ? [] : site.standing(id) ?? []))),
    see: (...ids) => seeThings(studio, ids),
    seeWork: (from) => seeWork(studio, from),
    stage: focusable(viewport.canvas),
    show: (...ids) => viewThings(studio, ids),
    pixel: (p) => viewport.aim.pixel(p),
    onFrame: (fn) => viewport.onFrame(() => fn()),
    middle: () => viewCentre(studio),
    share: sharing(note, () => (store.state.site.items.length ? linkTo(store.state.site, store.state.library, catalog()) : null)),
  };
  editing.say = note;
  mountSitePanel(tab, desk);
  mountChosenBar(stack, desk);
  mountDuty(stack, desk);
  mountOver(layout.stage, desk);
  mountVoice(layout.stage, desk);
  mountProblems(layout.hudTop, desk, new Wrong(site, () => !!editing.now.doing, (last) => [...stopped(studio, last), ...touching.problems(last)]));
  const act = (i: 1 | 2) => { const it = actsOn(desk, store.state.picked)[i]; if (it.off) note(it.title.split('  (')[0]); else it.run(); };
  bindSiteKeys(studio, editing, { copy: () => act(1), remove: () => act(2) });
  bindSiteClipboard(studio, editing);
  bindSiteViews(studio);
  bindArrival(studio);
  return desk;
}
