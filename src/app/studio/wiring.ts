/** What follows from a change in the store, for the robot, the overlays, the analysis and the camera. */
import { armFit } from '../../cad/assembly/mjcf/mounts';
import { compile } from '../../core/trajectory/plan';
import { settleTool } from '../library/edit/tools';
import { planOf } from '../modes/trajectory/playback';
import { toolAt, wornBy } from '../robots/tools/fitted';
import { viewSite } from '../site/place';
import { bindBackToWork } from '../site/work/duty';
import { acting } from '../stage/others/parked';
import type { StudioState } from '../state/types';
import { keepClipInView, keepStopsInView, keepSwingInView } from './framing';
import { pinLimbs } from './input/targets';
import type { Studio } from './studio';

/** The order matters: a listener reads what the ones before it have set. */
export function wireStore(studio: Studio): void {
  const { store, viewport, overlays, analysis, ik, motion } = studio;
  // A switch changes activeKey (and usually activeId) in one update; a library pick changes only activeId.
  store.on(['activeId', 'activeKey'], (s, changed) => {
    const switched = changed.has('activeKey'), fresh = s.fieldsOf !== s.activeId || studio.builds.startsAfresh(s.activeId);
    if (switched || !studio.goOn()) void studio.activate(fresh, fresh && !switched, true).then(() => changeTool(studio));
  });
  store.on(['scene', 'library'], () => studio.syncBystanders());
  store.on(['scene', 'library'], () => changeTool(studio));
  store.on(['focus'], (s) => {
    analysis.refreshProfile();
    pinLimbs(store, studio.session, s, false);
    placeGizmo(studio);
  });
  store.on(['cut', 'look', 'explode', 'isolate', 'section'], (s) => viewport.applyView({ cut: s.cut, look: s.look, explode: s.explode, isolate: s.isolate, section: s.section }));
  store.on(['targets'], (s) => {
    placeGizmo(studio);
    if (acting(s) === 'ik' && studio.session) ik.solve(studio.session, s.targets, s.q);
  });
  store.on(['waypoints', 'duration', 'stopOpts', 'pace'], () => analysis.refreshProfile());
  store.on(['waypoints', 'stopOpts', 'focus', 'selectedStop'], () => analysis.refreshStops());
  store.on(['selectedStop'], (s) => s.selectedStop !== null && keepStopsInView(studio, s.selectedStop));
  store.on(['selectedStop', 'waypoints', 'duration', 'stopOpts', 'pace'], (s) => {
    if (s.selectedStop === null) return;
    const i = Math.min(s.selectedStop, s.waypoints.length - 1);
    const time = compile(planOf(s)).arrive[i];
    if (i !== s.selectedStop || time !== s.time) store.set({ selectedStop: i, time });
  });
  store.on(['playing', 'mode'], (s) => s.selectedStop !== null && (s.playing || s.mode !== 'trajectory') && store.set({ selectedStop: null }));
  // Deferred: leaving Workspace mode switches the cloud off in a later listener of the same change.
  store.on(['overlays', 'mode', 'focus'], () => queueMicrotask(() => store.state.overlays.workspace && analysis.ensureWorkspace()));
  store.on(['mode', 'duty'], (s) => takeUp(studio, s));
  store.on(['mode'], (s, changed) => enterMode(studio, s, changed.has('activeKey')));
  store.on(['motion', 'mode', 'duty'], (s) => {
    const does = acting(s);
    if ((does === 'motion' || does === 'physics') && studio.session) keepSwingInView(viewport, studio.session);
    if (does !== 'motion' || !studio.session) return;
    const was = motion.clip, clip = motion.ensure(studio.session, s.motion.preset, s.motion.size, s.q);
    if (clip?.body && clip !== was) keepClipInView(viewport, studio.session, clip, clip.body);
  });
  // The handle goes along with a robot at its work, to be taken hold of.
  studio.bus.on(({ posed }) => {
    const { mode, duty } = store.state, { target } = overlays;
    if (mode === 'ik' && duty === 'on' && !target.gizmo.dragging) target.place(posed.frames.tip.p);
  }, 1000);
  bindBackToWork(store);
}

/** A fitted tool is compiled into the model, so it arrives as a new session, never a swap inside the live one. */
function changeTool(studio: Studio): void {
  const { store, session } = studio, { library, activeId, scene, activeKey } = store.state, entry = library.find((e) => e.id === activeId);
  if (!entry || !session || session.id !== (entry.catalogId ?? entry.id)) return;
  const { catalogId: arm } = entry, kind = toolAt(entry, scene.find((r) => r.key === activeKey)?.set);
  if (kind === undefined || wornBy(session) === kind) return;
  // An arm whose home moves with its tool restarts from it: the old pose would leave the tool buried.
  void studio.activate(!!arm && !!armFit(arm)?.home, false).then((now) => arm && now?.id === arm && settleTool(store, arm, now.fitted));
}

/** The drag gizmo always edits the focused limb's target. */
function placeGizmo({ store, overlays }: Studio): void {
  const t = store.state.targets[store.state.focus];
  if (t && !overlays.target.gizmo.dragging) overlays.target.place(t);
}

/** The robot in control does what the mode is for, unless it is at its work on the stage. */
function takeUp(studio: Studio, s: StudioState): void {
  const { store, analysis, overlays } = studio, does = acting(s);
  if (does === 'physics') {
    studio.physics?.reset(planOf(s));
    analysis.refreshProfile();
  } else studio.physics?.release();
  // Pins left over from an earlier IK visit would snap the robot back to that pose on the next drag.
  if (does !== 'ik' && s.targets.length) store.set({ targets: [] });
  pinLimbs(store, studio.session, s, true);
  overlays.trail.clear();
}

function enterMode(studio: Studio, s: StudioState, switched: boolean): void {
  const { store, analysis } = studio;
  if (s.mode === 'physics' && !s.touring && s.tab !== 'analysis') store.set({ tab: 'analysis' });
  if (s.mode === 'trajectory') {
    analysis.refreshProfile();
    if (!s.touring && !switched) keepStopsInView(studio);
  }
  if (s.mode === 'stage' && !switched) viewSite(studio);
  if (s.mode === 'workspace') store.set({ tab: 'analysis', overlays: { ...s.overlays, workspace: true } });
}
