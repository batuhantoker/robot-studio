/** The robots as a part of the stage that is built: they stand where the site has them, and the site has them where they stand. */
import type { Transform } from '../../core/math/linear/transform';
import { neatSpot } from '../../core/site/edit/snap/grid';
import { out } from '../../core/site/frames';
import type { Solid } from '../../core/site/kind';
import { hasJob } from '../../core/site/robots/fields';
import { standSolids } from '../../core/site/robots/stand';
import type { Body } from '../../core/site/run/behaviour';
import type { Placement, Spot } from '../../core/site/types';
import { footOf } from '../../scene/site/marks/foot';
import { boltedAt } from '../../scene/viewport/stand';
import { armReach } from '../robots/reach/along-floor';
import type { RobotSession } from '../robots/session';
import { ORIGIN } from '../stage/frame';
import { MAX_ROBOTS } from '../stage/loader';
import { SPACING, handover, nextKey } from '../stage/scene';
import type { LibraryEntry, SceneRobot, StudioState } from '../state/types';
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
  /** Everyone on the stage, where they are at this moment; those still loading have their places already. */
  bodies(): Body[];
}

/** Kept free round a robot's base (m). */
const ROOM = 0.5;

const loaded = ({ viewport, crew, session }: Studio, key: string) => (key === viewport.activeKey ? session : crew.session(key));

/** The stand under a robot at `at`, if it has one. */
const standAt = (robot: RobotSession | null | undefined, at: Spot): Solid[] =>
  (robot?.assembly.stand ? standSolids(boltedAt(robot.assembly), robot.assembly.stand).map((s) => ({ ...s, at: { ...out(at, s.at), z: s.at.z } })) : []);
/** Who walks about there goes round it. Its place is worked out in more than one way, and a last digit is enough to send them elsewhere. */
export function bodyOf(key: string, robot: RobotSession | null | undefined, at: Spot): Body {
  const spot = neatSpot(at);
  return { id: key, x: spot.x, y: spot.y, r: ROOM, solids: standAt(robot, spot) };
}
const spotOf = ({ R, p: [x, y] }: Transform): Spot => ({ x, y, yaw: Math.atan2(R[3], R[0]) });

export const drawnRobots = (studio: Studio): Drawn => ({
  preview: (key, at) => studio.previewBase(key, at),
  settle: () => studio.viewport.setAnchor(studio.viewport.placement),
  footOf(key, at) {
    const { viewport } = studio, robot = loaded(studio, key), drawn = viewport.placeOf(key);
    if (!robot || !drawn) return null;
    const [plate] = standAt(robot, at), foot = footOf(robot.assembly.root, viewport.site.group, spotOf(drawn));
    return plate ? { ...plate, part: foot.part, size: [plate.size[0], plate.size[1], foot.size[2]] } : { ...foot, at: out(at, foot.at) };
  },
  reach(key) {
    const robot = loaded(studio, key);
    return robot ? armReach(robot) : undefined;
  },
  bodies: () => studio.store.state.scene.map(({ key, base }) => {
    const drawn = studio.viewport.placeOf(key);
    return bodyOf(key, loaded(studio, key), drawn ? spotOf(drawn) : base);
  }),
});

export const placements = (scene: readonly SceneRobot[]): Placement[] =>
  scene.map(({ key, entryId, base: { x, y, yaw }, set }) => ({ key, entry: entryId, at: { x, y, yaw }, ...(set && { set }) }));

const same = (a: Placement, b: Placement): boolean =>
  a.key === b.key && a.entry === b.entry && a.at.x === b.at.x && a.at.y === b.at.y && a.at.yaw === b.at.yaw && JSON.stringify(a.set) === JSON.stringify(b.set);

/** On its place, with what that asks of it. */
const standing = ({ set: _, ...r }: SceneRobot, { at, set }: Placement): SceneRobot => ({ ...r, base: { ...at }, ...(set && { set }) });

export const alike = (a: readonly Placement[] = [], b: readonly Placement[] = []): boolean => a.length === b.length && a.every((r, i) => same(r, b[i]));

/** Those of a site's robots that the library has, before any robot stands on the stage. */
export const arriving = (robots: readonly Placement[], library: readonly LibraryEntry[]): SceneRobot[] =>
  robots.flatMap((r) => (r.entry && library.some((e) => e.id === r.entry) ? [standing({ key: r.key, entryId: r.entry, base: r.at, parked: null }, r)] : []));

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
 * others go, or come. Places kept for a robot are taken by those there are, in turn. Who is left over goes with the job
 * they had, and those without one wait in front.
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
  for (const [place, r] of found) scene.push(standing(r, place));
  const join = (r: SceneRobot) => scene.push(scene.some((o) => o.key === r.key) ? { ...r, key: nextKey(scene) } : r);
  arriving(wanted.filter((w) => !found.has(w)), s.library).forEach(join);
  const front = Math.min(...wanted.map((w) => w.at.y)) - 1.5;
  if (wanted.some((w) => !w.entry)) left.filter((r) => !hasJob(r.set)).forEach((r, i) => join({ ...r, base: { ...ORIGIN, x: i * SPACING, y: front } }));
  scene.splice(MAX_ROBOTS);
  const lead = scene.find((r) => r.key === s.activeKey) ?? scene[0];
  if (!lead) return {};
  return lead.key === s.activeKey && lead.entryId === s.activeId ? { scene } : handover(s, scene, lead.key, null);
}
