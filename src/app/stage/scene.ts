/** Robots on the stage: add, remove and move them, and switch which one the studio drives. */
import type { EffectorKind } from '../../core/robot/schema/types';
import { placed } from '../../core/site/edit/change';
import { BARE, hasJob } from '../../core/site/robots/fields';
import { equipped } from '../robots/tools/fitted';
import type { Store } from '../state/store';
import type { LibraryEntry, Parked, RobotBase, SceneRobot, StudioState } from '../state/types';
import { park, resumed } from './others/parked';
import { saveScene } from './storage';

type S = Store<StudioState>;

export const SPACING = 1.2;

/** How high the stand is that a robot has here (m). */
export const standOf = ({ set }: Pick<SceneRobot, 'set'>): number => Number(set?.stand ?? 0);

/** What the robot at a placement is loaded from. */
export function entryOf({ library }: Pick<StudioState, 'library'>, { entryId, set }: Pick<SceneRobot, 'entryId' | 'set'>): LibraryEntry | undefined {
  const entry = library.find((e) => e.id === entryId);
  return entry && equipped(entry, set);
}

/** And the one in control. */
export const activeEntry = (s: StudioState): LibraryEntry | undefined => entryOf(s, { ...s.scene.find((r) => r.key === s.activeKey), entryId: s.activeId });

export function nextKey(scene: readonly { key: string }[]): string {
  for (let n = 2; ; n++) if (!scene.some((r) => r.key === `r${n}`)) return `r${n}`;
}

/**
 * Make `key` the active robot: park the outgoing robot's fields on its placement, restore the incoming's.
 * One patch, because activeId listeners read the per-robot fields as soon as it changes.
 */
export function handover(s: StudioState, scene: SceneRobot[], key: string, outgoing: Parked | null): Partial<StudioState> {
  const incoming = scene.find((r) => r.key === key)!;
  return {
    scene: scene.map((r) => (r.key === key ? { ...r, parked: null } : r.key === s.activeKey ? { ...r, parked: outgoing } : r)),
    activeKey: key,
    duty: hasJob(incoming.set) ? 'on' : undefined,
    activeId: incoming.entryId,
    fieldsOf: incoming.parked?.q.length ? incoming.entryId : null,
    ...resumed(incoming.parked, s.mode),
  };
}

/** `left` is the pose the robot driven so far stays in, where that isn't the one set by hand. */
export function switchTo(store: S, key: string, left = store.state.q): void {
  const s = store.state;
  if (key !== s.activeKey && s.scene.some((r) => r.key === key)) store.set(handover(s, s.scene, key, park(s, left)));
}

/** Put a library entry on the stage and drive it; returns its placement key. */
export function addToScene(store: S, entryId: string, left = store.state.q): string {
  const s = store.state;
  const key = nextKey(s.scene);
  const base = { x: 0, y: Math.max(...s.scene.map((r) => r.base.y)) + SPACING, yaw: 0 };
  store.set(handover(s, [...s.scene, { key, entryId, base, parked: null }], key, park(s, left)));
  return key;
}

/** Take a robot off the stage; the last one stays. Removing the active robot drives its neighbour. */
export function removeFromScene(store: S, key: string): void {
  const s = store.state;
  const i = s.scene.findIndex((r) => r.key === key);
  if (i < 0 || s.scene.length < 2) return;
  const scene = s.scene.filter((r) => r.key !== key);
  store.set(key === s.activeKey ? handover(s, scene, scene[Math.max(0, i - 1)].key, null) : { scene });
}

/** Have a placement name another library entry; for the one in control that is a library pick. */
export function setEntry(store: S, key: string, entryId: string): void {
  const { scene, activeKey } = store.state;
  store.set(key === activeKey ? { activeId: entryId } : { scene: scene.map((r) => (r.key === key ? { ...r, entryId } : r)) });
}

export function setBase(store: S, key: string, base: RobotBase): void {
  store.set({ scene: store.state.scene.map((r) => (r.key === key ? { ...r, base } : r)) });
}

/** The tool of a placement, whatever arms like the one there wear; null for none. */
export function setTool(store: S, key: string, kind: EffectorKind | null): void {
  store.set({ scene: store.state.scene.map((r) => (r.key === key ? placed(r, { ...r.set, tool: kind ?? BARE }) : r)) });
}

/** The place of the robot in control without a tool of its own, for when the robot itself has it. */
export const untooled = ({ scene, activeKey }: StudioState): Partial<StudioState> =>
  (scene.some((r) => r.key === activeKey && r.set?.tool) ? { scene: scene.map((r) => (r.key === activeKey ? placed(r, { ...r.set, tool: '' }) : r)) } : {});

/** As the one before it was placed, with the job of that and the tool for it. A tool without a job goes with the robot. */
const inPlaceOf = (r: SceneRobot, entryId: string): SceneRobot => ({ ...(hasJob(r.set) ? r : placed(r, { ...r.set, tool: '' })), entryId });

/** Keep the stage in step with the library, and save it. */
export function bindScene(store: S): void {
  // Picking a robot in the library swaps the one at the active placement.
  store.on(['activeId'], (s) => {
    if (s.scene.some((r) => r.key === s.activeKey && r.entryId !== s.activeId)) {
      store.set({ scene: s.scene.map((r) => (r.key === s.activeKey ? inPlaceOf(r, s.activeId) : r)) });
    }
  });
  store.on(['library'], (s) => {
    const ids = new Set(s.library.map((e) => e.id));
    const scene = s.scene.filter((r) => r.key === s.activeKey || ids.has(r.entryId));
    if (scene.length !== s.scene.length) store.set({ scene });
  });
  store.on(['scene', 'activeKey'], saveScene);
}
