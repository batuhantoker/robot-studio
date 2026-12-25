/** The stage the user builds: what is changed on it, how it runs, and how it is drawn. */
import { type Patch, changed, without } from '../../../core/site/edit/change';
import { type History, begin, did, redone, undone } from '../../../core/site/edit/history';
import { landed } from '../../../core/site/edit/land';
import type { Robots } from '../../../core/site/edit/place';
import { kindOf } from '../../../core/site/kinds';
import { Plant } from '../../../core/site/run/plant';
import type { Standing } from '../../../core/site/solids';
import type { Placement, Settings, Site, Spot } from '../../../core/site/types';
import type { SiteView } from '../../../scene/site/view';
import { saveSite } from '../../site/storage';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import { type Drawn, alike, gathered, lacking, standAs } from './robots';
import { itemNow } from './standing';

/** A tab left in the background goes on from where it was. */
const MAX_STEP = 0.25;

export class SiteController {
  readonly plant: Plant;
  /** Whether the browser could keep the last change; without room the stage is gone with the page. */
  kept = true;
  private history: History;
  /** Robots of the site that the library doesn't have. */
  private away: Placement[];
  /** The last step was made outside the builder, as when Pilot drove a robot off. */
  private elsewhere = false;
  private readonly watching: { fn: () => void; every: number; since: number }[] = [];

  constructor(private readonly store: Store<StudioState>, private readonly view: Pick<SiteView, 'visible' | 'show' | 'pose' | 'pick'>, private readonly robots: Drawn) {
    this.away = lacking(store.state.site.robots, store.state.library);
    const site = { ...store.state.site, robots: gathered(store.state.scene, this.away) };
    store.set({ site });
    this.plant = new Plant(site);
    this.history = begin(site);
    view.show(this.plant.layout);
    store.on(['site'], (s) => {
      this.plant.refit(s.site);
      view.show(this.plant.layout);
      this.mark();
    });
    store.on(['scene'], () => this.robotsMoved());
    store.on(['picked'], () => this.mark());
    store.on(['mode'], (s) => s.mode === 'stage' ? this.enter(s) : s.picked.length && this.pick());
  }

  /** With every frame, `dt` seconds after the last. */
  tick(dt: number): void {
    if (!this.view.visible) return;
    const { surroundings, sitePace } = this.store.state;
    this.plant.robots = this.robots.bodies();
    if (surroundings.motion) this.plant.advance(Math.min(dt, MAX_STEP) * sitePace);
    this.view.pose(this.plant);
    // Whoever is picked may be walking.
    if (this.store.state.picked.some((id) => this.plant.layout.items.get(id)?.kind.group === 'people')) this.mark();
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

  /** Open another stage. The robots it came with come along; without any it takes those that are there. Returns how many the library doesn't have. */
  open(site: Site): number {
    this.history = begin(site);
    this.settle();
    return this.away.length;
  }

  /** The site with a change made to it, which can be undone and is saved. */
  change(site: Site): void {
    if (site === this.history.now && site === this.store.state.site) return;
    this.history = did(this.history, site);
    this.settle();
  }

  /** The site while something is being dragged about: nothing to undo yet. `change` settles it, `drop` takes it back. */
  preview(site: Site): void {
    const was = this.store.state.site.robots ?? [];
    this.store.set({ site });
    for (const r of site.robots ?? []) if (!alike([r], was.filter((o) => o.key === r.key))) this.robots.preview(r.key, r.at);
  }

  drop(): void {
    this.preview(this.history.now);
    this.robots.settle();
  }

  /** An item by its id, or a robot by its key, as it stands; null when it isn't there. */
  standing(id: string): Standing | null {
    const item = itemNow(this.plant, id);
    if (item) return item;
    const at = this.store.state.site.robots?.find((r) => r.key === id)?.at, foot = at && this.robots.footOf(id, at);
    return at ? { at, solids: foot ? [foot] : [] } : null;
  }

  /** Items by their id and robots by their key; nothing lets go of what is. */
  pick(...ids: string[]): void {
    this.store.set({ picked: ids });
  }

  /** Put a new item where it belongs and pick it; says what else changed, or why nothing did. */
  add(kind: string, view: Spot, set?: Settings): string | undefined {
    const known = kindOf(kind);
    if (!known) return;
    const { site, id, note } = landed(this.plant.layout, known, { view, picked: this.store.state.picked, robots: this.standings() }, set);
    this.change(site);
    if (id) this.pick(id);
    return note;
  }

  /** The robots as they stand, by their key. */
  standings(): Robots {
    return new Map((this.store.state.site.robots ?? []).flatMap(({ key }) => {
      const there = this.standing(key);
      return there ? [[key, there] as const] : [];
    }));
  }

  edit(id: string, patch: Patch): void {
    this.change(changed(this.history.now, id, patch));
  }

  remove(...ids: string[]): void {
    this.change(without(this.history.now, ids));
  }

  canUndo = (): boolean => !!this.history.past.length;
  canRedo = (): boolean => !!this.history.ahead.length;

  undo(): void {
    this.goTo(undone(this.history));
  }

  redo(): void {
    this.goTo(redone(this.history));
  }

  private goTo(h: History | null): void {
    if (!h) return;
    this.history = h;
    this.settle();
  }

  /** Show and keep the site as it is now, with the robots where it has them. */
  private settle(): void {
    const { state } = this.store, { now } = this.history;
    this.away = lacking(now.robots, state.library);
    const here = gathered(state.scene, this.away), stand = !now.robots || alike(now.robots, here) ? {} : standAs(state, now.robots);
    // One that stayed kept its place on the stage, whatever the site called it.
    const robots = stand.scene ? gathered(stand.scene, this.away) : here;
    this.elsewhere = false;
    this.keep(alike(now.robots, robots) ? now : { ...now, robots }, stand);
    this.robots.settle();
  }

  /** The step that was just made ends in `site`. */
  private keep(site: Site, more: Partial<StudioState> = {}): void {
    this.history = { ...this.history, now: site };
    this.store.set({ site, ...more });
    this.kept = saveSite(site);
  }

  /** Someone else moved, added or removed robots: a step of its own, however often it happens in a row. */
  private robotsMoved(): void {
    const { site, scene } = this.store.state, robots = gathered(scene, this.away);
    if (alike(site.robots, robots)) return;
    const now = { ...this.history.now, robots };
    if (!now.items.length && !this.canUndo()) {
      this.history = begin(now);
      this.store.set({ site: now });
      return;
    }
    if (!this.elsewhere) this.history = did(this.history, now);
    this.elsewhere = true;
    this.keep(now);
  }

  /** Mark what is picked; what is gone isn't any more. */
  private mark(): void {
    const { picked } = this.store.state, there = picked.map((id) => this.standing(id));
    if (there.includes(null)) this.pick(...picked.filter((_, i) => there[i]));
    else this.view.pick(there.filter((t) => t !== null));
  }

  /** The builder works on the user's own stage, whatever setting was there. */
  private enter({ surroundings }: StudioState): void {
    if (surroundings.environment !== 'built') this.store.set({ surroundings: { ...surroundings, environment: 'built' } });
  }
}
