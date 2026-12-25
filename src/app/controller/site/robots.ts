/** The robots as a part of the stage that is built: they stand where the site has them, and the site has them where they stand. */
import { out } from '../../../core/site/frames';
import type { Solid } from '../../../core/site/kind';
import type { Body } from '../../../core/site/run/behaviour';
import type { Placement, Spot } from '../../../core/site/types';
import { footOf } from '../../../scene/site/marks/foot';
import { armReach } from '../../robots/arm-reach';
import { ORIGIN } from '../../scene/frame';
import type { LibraryEntry, SceneRobot, StudioState } from '../../state/types';
import { MAX_ROBOTS } from '../stage/loader';
import { SPACING, handover, nextKey } from '../stage/scene';
import type { Studio } from '../studio/studio';

/** The robots as they are drawn. */
export interface Drawn {
  /** Show one at another spot for as long as it is dragged; `settle` ends that. */
  preview(key: string, at: Spot): void;
  settle(): void;
  /** The floor it takes up when it stands at `at`; null while it isn't there. */
  footOf(key: string, at: Spot): Solid | null;
  /** How far one that stays in its place reaches (m). */
  reach?(key: string): number | undefined;
  /** Everyone who is there, where they are at this moment. */
  bodies(): Body[];
}

/** Kept free round a robot's base (m). */
const ROOM = 0.5;

const loaded = ({ viewport, crew, session }: Studio, key: string) => (key === viewport.activeKey ? session : crew.session(key));

export const drawnRobots = (studio: Studio): Drawn => ({
  preview: (key, at) => studio.previewBase(key, at),
  settle: () => studio.viewport.setAnchor(studio.viewport.placement),
  footOf(key, at) {
    const { viewport } = studio, robot = loaded(studio, key), drawn = viewport.placeOf(key);
    if (!robot || !drawn) return null;
    const { R, p: [x, y] } = drawn, foot = footOf(robot.assembly.root, viewport.site.group, { x, y, yaw: Math.atan2(R[3], R[0]) });
    return { ...foot, at: out(at, foot.at) };
  },
  reach(key) {
    const robot = loaded(studio, key);
    return robot ? armReach(robot) : undefined;
  },
  bodies: () => studio.store.state.scene.flatMap(({ key }) => {
    const p = studio.viewport.placeOf(key)?.p;
    return p ? [{ id: key, x: p[0], y: p[1], r: ROOM }] : [];
  }),
});

export const placements = (scene: readonly SceneRobot[]): Placement[] => scene.map(({ key, entryId, base: { x, y, yaw } }) => ({ key, entry: entryId, at: { x, y, yaw } }));

const same = (a: Placement, b: Placement): boolean => a.key === b.key && a.entry === b.entry && a.at.x === b.at.x && a.at.y === b.at.y && a.at.yaw === b.at.yaw;

export const alike = (a: readonly Placement[] = [], b: readonly Placement[] = []): boolean => a.length === b.length && a.every((r, i) => same(r, b[i]));

/** Those of a site's robots that the library has, before any robot stands on the stage. */
export const arriving = (robots: readonly Placement[], library: readonly LibraryEntry[]): SceneRobot[] =>
  robots.flatMap(({ key, entry, at }) => (entry && library.some((e) => e.id === entry) ? [{ key, entryId: entry, base: { ...at }, parked: null }] : []));

/** Those it doesn't have. */
export const lacking = (robots: readonly Placement[] = [], library: readonly LibraryEntry[]): Placement[] =>
  robots.filter(({ entry }) => entry && !library.some((e) => e.id === entry));

/** The robots of a site: those that stand on the stage, and those that can't, which keep their places in it. */
export function gathered(scene: readonly SceneRobot[], away: readonly Placement[]): Placement[] {
  const all = placements(scene);
  for (const r of away) all.push(all.some((o) => o.key === r.key) ? { ...r, key: nextKey(all) } : r);
  return all;
}

/**
 * What has to change for the robots to stand as `wanted`. One that is there already stays loaded and only moves; the
 * others go, or come. Places kept for a robot are taken by those there are, in turn; who is left over stands in front.
 */
export function standAs(s: StudioState, wanted: readonly Placement[]): Partial<StudioState> {
  const left = [...s.scene], scene: SceneRobot[] = [], found = new Map<Placement, SceneRobot>();
  const claim = (is: (w: Placement, r: SceneRobot) => boolean) => {
    for (const w of wanted) {
      const i = found.has(w) ? -1 : left.findIndex((r) => is(w, r));
      if (i >= 0) found.set(w, left.splice(i, 1)[0]);
    }
  };
  claim((w, r) => r.key === w.key && r.entryId === w.entry);
  claim((w, r) => r.entryId === w.entry);
  claim((w) => !w.entry);
  for (const [{ at }, r] of found) scene.push({ ...r, base: { ...at } });
  for (const r of arriving(wanted.filter((w) => !found.has(w)), s.library)) scene.push(scene.some((o) => o.key === r.key) ? { ...r, key: nextKey(scene) } : r);
  const front = Math.min(...wanted.map((w) => w.at.y)) - 1.5;
  if (wanted.some((w) => !w.entry)) left.forEach((r, i) => scene.push({ ...r, base: { ...ORIGIN, x: i * SPACING, y: front } }));
  scene.splice(MAX_ROBOTS);
  const lead = scene.find((r) => r.key === s.activeKey) ?? scene[0];
  if (!lead) return {};
  return lead.key === s.activeKey && lead.entryId === s.activeId ? { scene } : handover(s, scene, lead.key, null);
}
