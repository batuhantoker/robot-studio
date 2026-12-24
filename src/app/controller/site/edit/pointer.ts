/** Picks what stands on the stage with a click, and drags what is picked over the floor. */
import { changed } from '../../../../core/site/edit/change';
import { onFloor, onGrid } from '../../../../core/site/edit/place';
import { itemOn } from '../../../../core/site/run/shape';
import type { Spot } from '../../../../core/site/types';
import type { Studio } from '../../studio/studio';

const SLOP = 4;

interface Press {
  id: number;
  x: number;
  y: number;
  item: string | null;
  /** Of the picked item, once it is dragged: where it stood, and where on the floor it was taken hold of. */
  drag: { was: Spot; from: { x: number; y: number } } | null;
}

export function bindSitePointer({ viewport, store, site }: Studio): void {
  const { canvas } = viewport;
  let press: Press | null = null;
  const floorAt = (x: number, y: number) => {
    const { from, dir } = viewport.aim.ray(x, y);
    return onFloor(from, dir);
  };
  const itemAt = (x: number, y: number) => {
    const { from, dir } = viewport.aim.ray(x, y);
    return itemOn(site.plant, from, dir)?.id ?? null;
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (store.state.mode !== 'stage' || e.button !== 0) return;
    press = { id: e.pointerId, x: e.clientX, y: e.clientY, item: itemAt(e.clientX, e.clientY), drag: null };
    // What is picked moves with the pointer; a drag from anywhere else turns the view, as ever.
    if (!press.item || !store.state.picked.includes(press.item)) return;
    e.stopImmediatePropagation();
    canvas.setPointerCapture(e.pointerId);
  }, { capture: true });

  canvas.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.id || !press.item || !store.state.picked.includes(press.item)) return;
    if (!press.drag) {
      const from = floorAt(press.x, press.y), was = site.plant.layout.items.get(press.item)?.item.at;
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < SLOP || !from || !was) return;
      press.drag = { was, from };
    }
    const at = floorAt(e.clientX, e.clientY), { was, from } = press.drag;
    if (at) site.preview(changed(store.state.site, press.item, { at: { ...was, x: onGrid(was.x + at.x - from.x), y: onGrid(was.y + at.y - from.y) } }));
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.id) return;
    const { item, drag, x, y } = press;
    press = null;
    if (drag) site.change(store.state.site);
    else if (Math.hypot(e.clientX - x, e.clientY - y) < SLOP) store.set({ picked: item ? [item] : [] });
  }, { capture: true });
  canvas.addEventListener('pointercancel', () => {
    if (press?.drag) site.drop();
    press = null;
  });
}
