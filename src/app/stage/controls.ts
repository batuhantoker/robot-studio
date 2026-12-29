/** What the On stage panel drives: the scene actions, what every robot is doing, the studio's live moves and the viewport's picking. */
import type { EffectorKind } from '../../core/robot/schema/types';
import { BARE } from '../../core/site/robots/fields';
import { modeInfo } from '../../ui/shell/modes';
import type { Doing, SceneControls, Skill } from '../../ui/stage/scene-robots/controls';
import type { RobotSession } from '../robots/session';
import { toolAt } from '../robots/tools/fitted';
import { coversOf, weldsOf } from '../site/work/covers';
import { sendsBack } from '../site/work/duty';
import type { Studio } from '../studio/studio';
import { MAX_ROBOTS } from './loader';
import { stageNames, stopText } from './names';
import { acting } from './others/parked';
import { removeFromScene, setBase } from './scene';

/** `tool` as `toolAt` has it. */
function skillOf({ recipe, base, rigs, prosthesis }: RobotSession, tool?: EffectorKind | null): Skill {
  const has = (is: (r: NonNullable<(typeof rigs)[number]>) => unknown) => rigs.some((r) => r && is(r)), does = has((r) => r.grip) ? 'holds' : has(coversOf) ? 'covers' : has(weldsOf) ? 'welds' : null;
  return { does, stands: base === 'fixed' && !prosthesis, ...(tool !== undefined ? { tool } : recipe && { built: true }) };
}

export function sceneControls(studio: Studio): SceneControls {
  const { store, viewport, crew, task } = studio;
  const inControl = (): Doing => {
    const { motion, waypoints } = store.state, mode = acting(store.state);
    const preset = mode === 'motion' ? studio.motion.presets.find((p) => p.id === motion.preset) : undefined;
    const plays = mode === 'trajectory' ? waypoints.length > 1
      : mode === 'motion' ? !!studio.motion.clip
        : mode === 'task' ? !!task.clip
          : mode === 'physics' && !!studio.physics?.sim;
    return { label: preset?.label ?? modeInfo(mode).label, plays };
  };

  return {
    robots: () => {
      const { scene, library, activeKey } = store.state, names = stageNames(scene, library);
      return scene.map((r) => ({ key: r.key, name: names.get(r.key)!, base: r.base, active: r.key === activeKey }));
    },
    doing: (key) => {
      const said = studio.site.plant.team.says(key);
      if (said) return { label: said.text, plays: true, state: said.state };
      const loaded = key === store.state.activeKey ? studio.session : key === viewport.activeKey || crew.session(key);
      if (!loaded) return { label: studio.loads(key) ? 'Loading…' : 'Not loaded', plays: false };
      if (key === store.state.activeKey) return inControl();
      const label = crew.doing(key);
      return label === null ? null : { label, plays: true };
    },
    skill: (key) => {
      const { scene, library } = store.state, robot = key === viewport.activeKey ? studio.session : crew.session(key), its = scene.find((r) => r.key === key), entry = library.find((e) => e.id === its?.entryId);
      return robot && skillOf(robot, entry && toolAt(entry, its!.set));
    },
    equip: (key, kind) => studio.site.edit(key, { set: { tool: kind ?? BARE } }),
    stopped: () => {
      const { stopped, scene, library } = store.state;
      return stopped && { contact: stopText(stopped, stageNames(scene, library)), pair: stopped.robots.length > 1 };
    },
    restart: () => {
      sendsBack(store);
      studio.restartStage();
      if (acting(store.state) === 'physics') studio.analysis.restartPhysics();
    },
    cap: () => MAX_ROBOTS,
    add: (entryId) => studio.addRobot(entryId),
    remove: (key) => removeFromScene(store, key),
    activate: (key) => studio.take(key),
    previewBase: (key, base) => studio.previewBase(key, base),
    setBase: (key, base) => setBase(store, key, base),
    frameAll: () => viewport.frameAll(),
    inset: (right) => viewport.setPanelInset(right),
    // Looking out, a click is for the camera; on a stage being built it picks what stands there.
    robotAt: (x, y) => (studio.pilot.lookingOut || store.state.mode === 'stage' ? null : viewport.robotHit(x, y)?.key ?? null),
    robotRoot: (key) => viewport.robotRoot(key),
    onChange: (fn) => void store.on(['scene', 'activeKey'], fn),
    onStatus: (fn) => {
      crew.onChange(fn);
      task.onChange(fn);
      store.on(['mode', 'doing', 'motion', 'waypoints', 'sessionVersion', 'playing', 'stopped', 'touching', 'unchecked', 'duty'], fn);
    },
  };
}
