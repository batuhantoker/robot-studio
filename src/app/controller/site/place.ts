/** Looking at a stage that is being built: all of it, some things on it, straight down, and the spot in the middle of the view. */
import type { Object3D } from 'three';
import { solidBox } from '../../../cad/common/lowest';
import { itemOn, solidsNow } from '../../../core/site/run/shape';
import type { Spot } from '../../../core/site/types';
import { extent } from '../../../scene/site/extent';
import { boxIn } from '../../../scene/viewport/site/look';
import { firstSeen } from '../../../scene/viewport/site/sight';
import type { Studio } from '../studio/studio';

/** Where something new goes: what the view is about, turned to run to the right of the picture. */
export const viewCentre = ({ viewport }: Pick<Studio, 'viewport'>): Spot => viewport.siteCamera.middle();

/** From now on the camera is the stage's, until another mode is entered. Once it is, all of the stage comes into view. */
export function viewSite({ viewport: { siteCamera }, store }: Pick<Studio, 'viewport' | 'store'>): void {
  if (siteCamera.working) siteCamera.whole();
  else siteCamera.enter(() => store.state.mode === 'stage');
}

/** Bring items and robots close, by their ids and keys, or everything when there are none; the second time back to where the camera was. */
export function viewThings({ viewport, site }: Pick<Studio, 'viewport' | 'site'>, ids: readonly string[]): void {
  const { siteCamera, site: { group } } = viewport, box = extent(ids.flatMap((id) => solidsNow(site.plant, id)));
  for (const root of ids.map((id) => viewport.robotRoot(id))) if (root) box.union(boxIn(group, solidBox(root)));
  if (box.isEmpty()) siteCamera.whole();
  else siteCamera.close(box);
}

/** F shows what is picked, or everything, and T looks straight down; a double click brings a thing or a robot close. */
export function bindSiteViews(studio: Studio): void {
  const { viewport, store, site } = studio;
  addEventListener('keydown', (e) => {
    if (store.state.mode !== 'stage' || e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea, select')) return;
    const key = e.key.toLowerCase();
    if (key === 't') viewport.siteCamera.lookDown();
    else if (key === 'f') viewThings(studio, store.state.picked);
    else return;
    e.preventDefault();
  });

  viewport.canvas.addEventListener('dblclick', ({ clientX: x, clientY: y }) => {
    if (store.state.mode !== 'stage') return;
    const caster = viewport.ray(x, y), { from, dir } = viewport.aim.ray(x, y);
    const far = (o: Object3D | null) => (o && firstSeen(caster, [o])?.distanceTo(caster.ray.origin)) ?? Infinity;
    const robot = viewport.robotAt(x, y), id = robot && far(viewport.robotRoot(robot)) < far(viewport.site.group) ? robot : itemOn(site.plant, from, dir)?.id;
    if (id) viewThings(studio, [id]);
  });
}
