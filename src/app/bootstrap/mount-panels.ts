/** Mount every panel into the layout. */
import { TOOL_MODES, isPendulum } from '../../core/robot/config/pendulum';
import { saveSurroundings } from '../../scene/stage/surroundings';
import { ikPanel } from '../../ui/analysis/ik-panel';
import { physicsPanel } from '../../ui/analysis/physics-panel';
import { trajectoryExportPanel } from '../../ui/analysis/trajectory-export';
import { trajectoryPanel } from '../../ui/analysis/trajectory-panel';
import { workspacePanel } from '../../ui/analysis/workspace-panel';
import { deletedNote } from '../../ui/builder/deleted';
import { mountBuilder } from '../../ui/builder/panel';
import { mountPartsPanel } from '../../ui/builder/parts/panel';
import { mountQuestion } from '../../ui/builder/parts/purpose/question';
import { mountRobotActions } from '../../ui/builder/robot-actions';
import { h } from '../../ui/dom/h';
import { mountGraphs } from '../../ui/graphs/drawer';
import { mountLibrary } from '../../ui/library/panel';
import { mountLive } from '../../ui/live/panel';
import { mountMath } from '../../ui/math/panel';
import { mountMotionBar } from '../../ui/motion/bar';
import { mountPilotBar } from '../../ui/pilot/bar';
import { mountPilotPad } from '../../ui/pilot/touch-pad';
import { mountRenderOverlay } from '../../ui/render/overlay';
import { mountRubikBar } from '../../ui/rubik/bar';
import { mountAnalysisPane } from '../../ui/shell/analysis-pane';
import { focusPicker } from '../../ui/shell/focus-picker';
import { mountGuide } from '../../ui/shell/guide';
import type { Layout } from '../../ui/shell/layout';
import { mountLeftTabs } from '../../ui/shell/left-tabs';
import { isMobile } from '../../ui/shell/mobile/media';
import { mountModeBar } from '../../ui/shell/mode-bar';
import { reveal } from '../../ui/shell/reveal';
import { mountRightTabs } from '../../ui/shell/right-panel';
import { mountTopbar } from '../../ui/shell/topbar';
import { comparePane } from '../../ui/site/compare/pane';
import type { Desk } from '../../ui/site/desk';
import { mountSiteBar } from '../../ui/site/run/bar';
import { siteReport } from '../../ui/site/run/report';
import { mountUndo } from '../../ui/site/undo';
import { mountSceneRobots } from '../../ui/stage/scene-robots/panel';
import { mountStageSettings } from '../../ui/stage/settings';
import { mountTaskBar } from '../../ui/task/bar';
import { mountMaterialLegend } from '../../ui/teardown/material-legend';
import { mountPartsCard } from '../../ui/teardown/parts-card';
import { mountViewMenu } from '../../ui/teardown/toolbar';
import { mountTrajectoryBar } from '../../ui/trajectory/bar';
import { givenName } from '../library/builder/names';
import { firstChoice } from '../library/builder/parts';
import { catalog } from '../library/catalog';
import { libraryActions, removeRobot } from '../library/edit/actions';
import { linkIssue } from '../library/link/built';
import { Trials } from '../site/compare/trials';
import { sceneControls } from '../stage/controls';
import { shownSurroundings } from '../stage/setting';
import type { LibraryEntry } from '../state/types';
import { bindMobileStage } from '../studio/input/mobile-stage';
import { exportTrajectory } from '../studio/render/export';
import { canRenderVideo } from '../studio/render/recorder';
import type { Studio } from '../studio/studio';
import { bindPhoneView } from './phone-view';
import { mountStageDesk } from './stage-desk';

/** What a robot is, unless its name says so already. */
const about = (e?: LibraryEntry): string => (!e || (e.build && !givenName(e.title, e.build, catalog())) ? '' : e.subtitle);

export function mountPanels(layout: Layout, studio: Studio): Desk {
  const { store } = studio;
  const active = () => store.state.library.find((e) => e.id === store.state.activeId);
  const guide = mountGuide(store, () => document.querySelector('.top-right .help'));
  mountTopbar(layout.topbar, store, () => [active()?.title ?? '', about(active())], focusPicker(store, studio.bus), (m) => (m === 'pilot' ? studio.pilot.available() : !TOOL_MODES.includes(m) || !isPendulum(studio.session?.spec)), guide.open, mountGraphs(layout.graphs, studio.bus, store, () => !!studio.physics?.lab?.running));
  const left = mountLeftTabs(layout.left, store);
  // The Build tab of a built robot has no place for what went wrong in the library.
  const base = libraryActions(store, (m) => (active()?.build ? layout.setLoading(m, true) : store.set({ draftError: m })), () => studio.session);
  const remove = () => deleted(removeRobot(store, (id) => studio.addRobot(id)));
  const question = mountQuestion(left.build, store, studio.builds, {
    byParts: (fresh) => (fresh ? actions.build() : parts.choose('base')),
    back: () => (reveal('robots'), left.robots.querySelector<HTMLElement>('.new-robot > button')?.focus()),
  });
  const parts = mountPartsPanel(left.build, store, studio.builds, remove);
  const actions = {
    ...base,
    remove,
    create: () => (base.create(), reveal('build')),
    forJob: () => (reveal('build'), question.ask()),
    build: (part?: string) => {
      const next = firstChoice(part, catalog());
      if (!next) return layout.setLoading('The parts didn’t load. Check your connection and try again.', true);
      studio.builds.add(next.build);
      reveal('build');
      parts.choose(next.open);
    },
  };
  mountLibrary(left.robots, store, actions);
  mountRobotActions(left.build, store, actions);
  mountBuilder(left.build, store, (raw) => studio.commitDraft(raw));
  const deleted = deletedNote(left.build);
  const issue = linkIssue(new URLSearchParams(location.search), catalog());
  // Told once the usual robot stands there: the message only stays for a few seconds.
  const told = store.on(['sessionVersion'], () => {
    told();
    if (issue) layout.setLoading(issue, true);
  });
  const panes = mountRightTabs(layout.right, store), robots = sceneControls(studio), trials = new Trials(store, studio.site, catalog, isMobile());
  mountLive(panes.live, store, studio.bus);
  mountMath(panes.math, store, studio.bus, () => studio.ik.result);
  mountAnalysisPane(panes.analysis, store, [
    { modes: ['ik'], el: ikPanel(store, studio.bus, studio.analysis) },
    { modes: ['trajectory'], el: trajectoryPanel(store, studio.bus, studio.analysis) },
    { modes: ['trajectory'], el: trajectoryExportPanel(store, {
      canRender: canRenderVideo(),
      render: (settings) => studio.recorder.start(settings),
      cancel: () => studio.recorder.cancel(),
      onProgress: (fn) => studio.recorder.onProgress(fn),
      exportData: (format, rate) => exportTrajectory(studio.session, store.state, format, rate),
    }) },
    { modes: ['physics'], el: physicsPanel(store, studio.bus, studio.analysis, () => studio.session) },
    { modes: ['workspace'], el: workspacePanel(store, studio.analysis) },
    { modes: ['stage'], el: comparePane({ trials, see: (key) => desk.see(key), undo: () => studio.site.undo(), note: (text, act) => desk.note(text, act) }) },
    { modes: ['stage'], el: siteReport({ store, site: studio.site, robots, addOperator: (at) => (studio.site.pick(at), desk.add('operator', { at })) }) },
  ]);
  const stack = h('div.toolbar-stack.dock-stack');
  layout.hudBottom.append(stack);
  mountModeBar(stack, store, studio.analysis);
  const view = mountViewMenu(layout.tools, store);
  mountMotionBar(stack, store, () => studio.motion.presets);
  mountTaskBar(stack, store, studio.task);
  mountRubikBar(stack, store, studio.rubik);
  mountPilotBar(stack, store, studio.pilot, studio.bus);
  mountSiteBar(stack, { store, site: studio.site, robots, camera: studio.viewport.siteCamera });
  mountPilotPad(layout.stage, store, studio.pilot);
  mountTrajectoryBar(stack, store, studio.bus, studio.analysis, { list: () => studio.trajectoryPresets(), load: (id) => studio.loadTrajectoryPreset(id) });
  mountMaterialLegend(layout.hudTop, store, () => studio.session?.assembly ?? null);
  mountPartsCard(layout.hudTop, store, () => studio.session?.assembly ?? null, (o) => studio.viewport.flash(o), view.parts);
  mountRenderOverlay(layout.stage, studio.recorder);
  mountStageSettings(layout.tools, store);
  mountSceneRobots(layout.tools, studio.viewport.stage, store, robots, (fn) => studio.viewport.onFrame(() => fn()));
  mountUndo(layout.tools, store, studio.site);
  const desk = mountStageDesk(layout, left.stage, stack, studio, robots, trials);
  bindMobileStage(studio);
  bindPhoneView(studio.viewport);
  studio.viewport.setSurroundings(shownSurroundings(store.state));
  store.on(['surroundings', 'scene', 'activeId', 'mode'], (s) => studio.viewport.setSurroundings(shownSurroundings(s)));
  store.on(['surroundings'], (s) => saveSurroundings(s.surroundings));
  return desk;
}
