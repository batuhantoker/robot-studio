/** What the panels can have tried out on the stage as it is: which arm does the job of a robot best, and where a robot does it best. */
import { CAD } from '../../../core/site/file/write';
import { turned } from '../../../core/site/frames';
import { WEARS, hasJob } from '../../../core/site/robots/fields';
import type { Place } from '../../../core/site/robots/spot/look';
import type { Placement, Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import { fitTool } from '../../library/edit/tools';
import { fittedTool } from '../../robots/tools/fitted';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState } from '../../state/types';
import type { SiteController } from '../controller';
import type { Shelf } from '../trial/open';
import { movedTo } from '../trial/spot';
import { toolOf } from './arms';
import { Aside } from './aside/aside';
import { Comparison, FEW } from './comparison';
import type { Able } from './tried';

/** What has a say in how a job goes besides the arm that does it and where that stands. */
const besides = ({ id, items, robots = [] }: Site, key: string, { own }: Shelf): string =>
  JSON.stringify([id, items, robots.map((r) => (r.key === key ? [toolOf(r.entry ?? '', r.set, own), { ...r.set, stand: 0 }] : r))]);

const NEAR = 0.005;
const stands = ({ at, set }: Placement, { at: to, stand }: Place): boolean => Math.max(Math.hypot(at.x - to.x, at.y - to.y), Math.abs(turned(at.yaw - to.yaw)), Math.abs(Number(set?.stand ?? 0) - stand)) < NEAR;

export class Trials {
  readonly comparison: Comparison;
  /** The robot a place is looked for, while one is. */
  looking: string | null = null;
  private readonly listening: (() => void)[] = [];
  private readonly tell = () => this.listening.forEach((fn) => fn());

  /** `small` is a computer with little memory: robots are tried one at a time there. */
  constructor(private readonly store: Store<StudioState>, private readonly site: Pick<SiteController, 'change'>, private readonly catalog: () => Catalog | null, small = false, private readonly aside = () => new Aside(undefined, small ? 1 : undefined)) {
    this.comparison = new Comparison(aside(), this.tell, small ? FEW : undefined);
    store.on(['site', 'library'], () => {
      const { now } = this.comparison;
      if (!now) return;
      // Another stage, or the robot has gone.
      if (now.site.id !== store.state.site.id || !this.placeOf(now.key)?.entry) this.comparison.end();
      else this.tell();
    });
  }

  /** Whenever something about them has changed. */
  onChange(fn: () => void): void {
    this.listening.push(fn);
  }

  /** Whether it has a job that somebody else could do. */
  can(key: string): boolean {
    const its = this.placeOf(key);
    return !!its?.entry && hasJob(its.set) && !!this.catalog();
  }

  compare(key: string): void {
    const { site, shelf } = this.stage();
    void this.comparison.start(site, shelf, key, this.entryOf(key)?.build?.arm ?? this.armAt(key));
  }

  /** The arm of the library that has the job now. One in a robot built from parts is another matter: it stands on the base of that. */
  armAt(key: string): string | null {
    return this.entryOf(key)?.catalogId ?? null;
  }

  /** Whether an arm that was tried stands where it did best. */
  isThere({ arm, place }: Able): boolean {
    const { now } = this.comparison, its = now && this.placeOf(now.key);
    return !!its && its.entry === `${CAD}${arm}` && stands(its, place);
  }

  /** Whether the stage is another one since. */
  get stale(): boolean {
    const { now } = this.comparison, { site, shelf } = this.stage();
    return !!now && besides(site, now.key, shelf) !== besides(now.site, now.key, now.shelf);
  }

  /** Puts an arm that was tried where it did best. */
  put({ arm, place }: Able): void {
    const { now } = this.comparison, { store } = this, entry = store.state.library.find((e) => e.id === `${CAD}${arm}`);
    if (!now || !entry) return;
    if (fittedTool(arm) !== now.tool) fitTool(store, entry, now.tool);
    const { site } = store.state;
    this.site.change(movedTo({ ...site, robots: site.robots!.map((r) => (r.key === now.key ? { ...r, entry: entry.id } : r)) }, now.key, place));
  }

  /** Puts a robot where it does its job best, and says what came of it; `moved` is whether there is something to undo. */
  async place(key: string): Promise<{ says: string; moved: boolean }> {
    const { site, shelf } = this.stage(), before = besides(site, key, shelf), was = this.placeOf(key)?.entry, still = (says: string) => ({ says, moved: false });
    this.looking = key;
    this.tell();
    const place = await this.aside().ask('place', { site, key }, shelf).catch((e: Error) => `That didn’t work out: ${e.message}`);
    this.looking = null;
    this.tell();
    const its = this.placeOf(key), now = this.stage();
    if (typeof place === 'string') return still(`${place}${/[.!?]$/.test(place) ? '' : '.'}`);
    if (its?.entry !== was || besides(now.site, key, now.shelf) !== before) return still('The stage has changed meanwhile, so it stays where it is.');
    if (its && stands(its, place)) return still('It stands at its best place already.');
    this.site.change(movedTo(this.store.state.site, key, place));
    return { says: 'It stands where it does its job best now.', moved: true };
  }

  private placeOf(key: string): Placement | undefined {
    return this.store.state.site.robots?.find((r) => r.key === key);
  }

  private entryOf(key: string): LibraryEntry | undefined {
    return this.store.state.library.find((e) => e.id === this.placeOf(key)?.entry);
  }

  /** With what its arms wear, which only this page knows, and the robots that only this browser has. */
  private stage(): { site: Site; shelf: Shelf } {
    const { site, library } = this.store.state, robots = site.robots ?? [], own = library.filter((e) => e.group === 'mine' && robots.some((r) => r.entry === e.id));
    return {
      site: { ...site, robots: robots.map((r) => { const id = library.find((e) => e.id === r.entry)?.catalogId, tool = id && fittedTool(id); return tool ? { ...r, entry: `${r.entry}${WEARS}${tool}` } : r; }) },
      shelf: { ...this.catalog()!, own },
    };
  }
}
