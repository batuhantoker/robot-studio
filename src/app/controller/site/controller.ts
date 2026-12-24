/** The stage the user builds: what is changed on it, how it runs, and how it is drawn. */
import { type Patch, added, changed, without } from '../../../core/site/edit/change';
import { type History, begin, did, redone, undone } from '../../../core/site/edit/history';
import { roomFor } from '../../../core/site/edit/place';
import { kindOf } from '../../../core/site/kinds';
import { Plant } from '../../../core/site/run/plant';
import type { Settings, Site, Spot } from '../../../core/site/types';
import type { SiteView } from '../../../scene/site/view';
import { saveSite } from '../../site/storage';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';

/** A tab left in the background goes on from where it was. */
const MAX_STEP = 0.25;
/** Kept free for a robot where its base stands (m). */
const ROBOT = 0.5;

export class SiteController {
  readonly plant: Plant;
  private history: History;
  private readonly watching: { fn: () => void; every: number; since: number }[] = [];

  constructor(private readonly store: Store<StudioState>, private readonly view: Pick<SiteView, 'visible' | 'show' | 'pose' | 'pick'>) {
    const { site } = store.state;
    this.plant = new Plant(site);
    this.history = begin(site);
    view.show(this.plant.layout);
    store.on(['site'], (s) => {
      if (s.site.id !== this.history.now.id) this.history = begin(s.site);
      this.plant.refit(s.site);
      view.show(this.plant.layout);
      if (s.picked && !this.plant.layout.items.has(s.picked)) store.set({ picked: null });
    });
    store.on(['picked'], (s) => view.pick(s.picked));
    store.on(['mode'], (s) => s.mode === 'stage' ? this.enter(s) : s.picked && store.set({ picked: null }));
  }

  /** With every frame, `dt` seconds after the last. */
  tick(dt: number): void {
    if (!this.view.visible) return;
    const { surroundings, sitePace } = this.store.state;
    if (surroundings.motion) this.plant.advance(Math.min(dt, MAX_STEP) * sitePace);
    this.view.pose(this.plant);
    for (const w of this.watching) {
      w.since += dt;
      if (w.since < w.every) continue;
      w.since = 0;
      w.fn();
    }
  }

  /** Tell a panel how the stage is doing, at most `hz` times a second while it is shown. */
  watch(fn: () => void, hz = 5): void {
    this.watching.push({ fn, every: 1 / hz, since: 0 });
  }

  /** The site with a change made to it, which can be undone and is saved. */
  change(site: Site): void {
    if (site === this.history.now && site === this.store.state.site) return;
    this.history = did(this.history, site);
    this.settle(site);
  }

  /** The site while something is being dragged about: nothing to undo yet. `change` settles it, `drop` takes it back. */
  preview(site: Site): void {
    this.store.set({ site });
  }

  drop(): void {
    this.store.set({ site: this.history.now });
  }

  /** Put a new item on the stage, as near to a spot as there is room, and pick it. */
  add(kind: string, near: Spot, set?: Settings): void {
    const known = kindOf(kind);
    if (!known) return;
    const robots = this.store.state.scene.map(({ key, base }) => ({ id: key, x: base.x, y: base.y, r: ROBOT }));
    const [site, id] = added(this.history.now, known, roomFor(this.plant.layout, known, near, robots, set), set);
    this.change(site);
    this.store.set({ picked: id });
  }

  edit(id: string, patch: Patch): void {
    this.change(changed(this.history.now, id, patch));
  }

  remove(...ids: string[]): void {
    this.change(without(this.history.now, ids));
  }

  canUndo(): boolean {
    return !!this.history.past.length;
  }

  canRedo(): boolean {
    return !!this.history.ahead.length;
  }

  undo(): void {
    this.goTo(undone(this.history));
  }

  redo(): void {
    this.goTo(redone(this.history));
  }

  private goTo(h: History | null): void {
    if (!h) return;
    this.history = h;
    this.settle(h.now);
  }

  private settle(site: Site): void {
    this.store.set({ site });
    saveSite(site);
  }

  /** The builder works on the user's own stage, whatever setting was there. */
  private enter({ surroundings }: StudioState): void {
    if (surroundings.environment !== 'built') this.store.set({ surroundings: { ...surroundings, environment: 'built' } });
  }
}
