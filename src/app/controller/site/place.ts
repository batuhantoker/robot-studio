/** Looking at a stage that is being built: all of it, some things on it, straight down, and the spot in the middle of the view. */
import type { Box3 } from 'three';
import { solidBox } from '../../../cad/common/lowest';
import { solidsNow } from '../../../core/site/run/shape';
import type { Spot } from '../../../core/site/types';
import { extent } from '../../../scene/site/extent';
import { boxIn } from '../../../scene/viewport/site/look';
import type { Studio } from '../studio/studio';
import { underPixel } from './edit/under';

/** Where something new goes: what the view is about, turned to run to the right of the picture. */
export const viewCentre = ({ viewport }: Pick<Studio, 'viewport'>): Spot => viewport.siteCamera.middle();

/** From now on the camera is the stage's, until another mode is entered. Once it is, all of the stage comes into view. */
export function viewSite({ viewport: { siteCamera }, store }: Pick<Studio, 'viewport' | 'store'>): void {
  if (siteCamera.working) siteCamera.whole();
  else siteCamera.enter(() => store.state.mode === 'stage');
}

type Seen = Pick<Studio, 'viewport' | 'site'>;

/** The box round items and robots, by their ids and keys, where they are now. */
function boxOf({ viewport, site }: Seen, ids: readonly string[]): Box3 {
  const box = extent(ids.flatMap((id) => solidsNow(site.plant, id)));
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
