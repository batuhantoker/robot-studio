/** Looking at a stage that is being built: all of it, some things on it, straight down, and the spot in the middle of the view. */
import { Box3, MathUtils, Vector3 } from 'three';
import { solidBox } from '../../cad/common/lowest';
import { flat, out } from '../../core/site/frames';
import type { Side } from '../../core/site/ready/lay';
import { lengthOf } from '../../core/site/robots/arm/ready';
import type { Arm } from '../../core/site/robots/arm/types';
import { hasJob } from '../../core/site/robots/fields';
import { solidsNow } from '../../core/site/run/shape';
import type { Spot } from '../../core/site/types';
import { extent } from '../../scene/site/extent';
import { boxIn } from '../../scene/viewport/site/look';
import type { Studio } from '../studio/studio';
import { underPixel } from './edit/under';

/** Where a robot works it is about so far to each side of it, and so far up (m). */
const CELL = { wide: 1.2, high: 1.8 };
/** Most of what an arm does it does so far from its base, as a share of its length. */
const WORK = 0.6;

/** Where something new goes: what the view is about, turned to run to the right of the picture. */
export const viewCentre = ({ viewport }: Pick<Studio, 'viewport'>): Spot => viewport.siteCamera.middle();

/** From now on the camera is the stage's, until another mode is entered. Once it is, all of the stage comes into view. */
export function viewSite({ viewport: { siteCamera }, store }: Pick<Studio, 'viewport' | 'store'>): void {
  if (siteCamera.working) siteCamera.whole();
  else siteCamera.enter(() => store.state.mode === 'stage');
}

type Seen = Pick<Studio, 'viewport' | 'site'>;

/** The box round items and robots, by their ids and keys, where they are now, and round the corners of their rounds. */
function boxOf({ viewport, site }: Seen, ids: readonly string[]): Box3 {
  const box = extent(ids.flatMap((id) => solidsNow(site.plant, id)));
  for (const p of ids.map((id) => site.plant.layout.items.get(id))) if (p?.kind.group === 'people') for (const [x, y] of p.it.path) { const c = out(p.item.at, flat(x, y)); box.expandByPoint(new Vector3(c.x, c.y, 0)); }
  for (const root of ids.map((id) => viewport.robotRoot(id))) if (root) box.union(boxIn(viewport.site.group, solidBox(root)));
  return box;
}

/** Bring things and robots close, or everything when there are none; the second time back to where the camera was. */
export function viewThings(studio: Seen, ids: readonly string[]): void {
  const box = boxOf(studio, ids), { siteCamera } = studio.viewport;
  if (box.isEmpty()) siteCamera.whole();
  else siteCamera.close(box);
}

/** Glide along to things and robots that are out of view, or to all of the stage when there are none. */
export function seeThings(studio: Seen, ids: readonly string[]): void {
  const box = boxOf(studio, ids), { siteCamera } = studio.viewport;
  if (!ids.length) siteCamera.all();
  else if (!box.isEmpty()) siteCamera.show(box);
}

/** A stage that has just been opened: where its robots work, and what is round that; all of it where none does. */
export function seeWork({ viewport: { siteCamera }, store }: Pick<Studio, 'viewport' | 'store'>, from?: Side): void {
  const cells = (store.state.site.robots ?? []).filter((r) => hasJob(r.set)).map(({ at: { x, y } }) => new Box3(new Vector3(x - CELL.wide, y - CELL.wide, 0), new Vector3(x + CELL.wide, y + CELL.wide, CELL.high)));
  siteCamera.all(cells.length ? cells.reduce((all, box) => all.union(box)) : undefined, from && { ...from, turn: MathUtils.degToRad(from.turn), lift: MathUtils.degToRad(from.lift) });
}

/** How the robot in control is seen once the stage is left: with the place round it that it works in. */
export function viewCell({ viewport }: Pick<Studio, 'viewport'>, arm: Arm): void {
  const [x, y, z] = arm.base.p, r = WORK * lengthOf(arm, arm.ready), { group } = viewport.site;
  group.updateWorldMatrix(true, false);
  viewport.fitBox(new Box3(new Vector3(x - r, y - r, Math.max(0, z - r)), new Vector3(x + r, y + r, z + r / 2)).applyMatrix4(group.matrixWorld));
}

/** What is new on the stage and picked glides into view if it is out of it. */
function showNew(studio: Studio): void {
  const { store, viewport } = studio, all = () => new Set([...store.state.site.items.map((i) => i.id), ...store.state.scene.map((r) => r.key)]);
  let known = all();
  store.on(['picked'], ({ mode, picked }) => {
    const fresh = picked.filter((id) => !known.has(id));
    known = all();
    const box = mode === 'stage' && fresh.length ? boxOf(studio, fresh) : null;
    if (box && !box.isEmpty()) viewport.siteCamera.show(box);
  });
}

/** F shows what is picked, or everything, and T looks straight down; a double click brings a thing or a robot close. */
export function bindSiteViews(studio: Studio): void {
  const { viewport, store } = studio;
  showNew(studio);
  addEventListener('keydown', (e) => {
    if (store.state.mode !== 'stage' || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea, select')) return;
    const key = e.key.toLowerCase();
    if (key === 't') viewport.siteCamera.lookDown();
    else if (key === 'f') viewThings(studio, store.state.picked);
    else return;
    e.preventDefault();
  });

  viewport.canvas.addEventListener('dblclick', ({ clientX: x, clientY: y }) => {
    const on = store.state.mode === 'stage' ? underPixel(studio, x, y) : null;
    if (on) viewThings(studio, [on.id]);
  });
}
