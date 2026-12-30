/** What the panels can have tried out on the stage as it is: which arm does the job of a robot best, and where robots do theirs best. */
import { CAD } from '../../../core/site/file/write';
import type { Catalog } from '../../library/catalog';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState } from '../../state/types';
import type { SiteController } from '../controller';
import { movedTo } from '../trial/spot';
import { Aside } from './aside/aside';
import { Comparison, FEW } from './comparison';
import { Places } from './places';
import { type Sent, besides, robotAt, sent, stands } from './stage';
import { type Able, withArm } from './tried';

export class Trials {
  readonly comparison: Comparison;
  readonly places: Places;
  private readonly listening: (() => void)[] = [];
  private readonly tell = () => this.listening.forEach((fn) => fn());

  /** `small` is a computer with little memory: robots are tried one at a time there. */
  constructor(private readonly store: Store<StudioState>, private readonly site: Pick<SiteController, 'change' | 'plant' | 'standings'>, private readonly catalog: () => Catalog | null, small = false, aside = () => new Aside(undefined, small ? 1 : undefined)) {
    this.comparison = new Comparison(aside(), this.tell, small ? FEW : undefined);
    this.places = new Places(store, site, catalog, aside, this.tell);
    store.on(['site', 'library'], () => {
      const { now } = this.comparison;
      if (!now) return;
      // Another stage, or the robot has gone.
      if (now.site.id !== store.state.site.id || !robotAt(store.state.site, now.key)?.entry) this.comparison.end();
      else this.tell();
    });
  }

  /** Whenever something about them has changed. */
  onChange(fn: () => void): void {
    this.listening.push(fn);
  }

  /** Whether it has a job that other arms could be tried at: nobody knows yet how to do that at a line where something is built. */
  can(key: string): boolean {
    return this.places.can(key) && !this.places.lineOf(key);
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
    const { now } = this.comparison, its = now && robotAt(this.store.state.site, now.key);
    return !!its && its.entry === `${CAD}${arm}` && stands(its, place);
  }

  /** Whether the stage is another one since. */
  get stale(): boolean {
    const { now } = this.comparison;
    return !!now && besides(this.stage(), now.key) !== besides(now, now.key);
  }

  /** Puts an arm that was tried where it did best, with the tool it had then. */
  put({ arm, place }: Able): void {
    const { now } = this.comparison, { site, library } = this.store.state;
    if (now && library.some((e) => e.id === `${CAD}${arm}`)) this.site.change(movedTo(withArm(site, now.key, arm, now.tool), now.key, place));
  }

  private entryOf(key: string): LibraryEntry | undefined {
    return this.store.state.library.find((e) => e.id === robotAt(this.store.state.site, key)?.entry);
  }

  private stage(): Sent {
    return sent(this.store.state, this.catalog()!);
  }
}
