/** Better places for robots of the stage: for one where it does its job best, and at a line for all who work there where they get the most done together. */
import { isNoWorse } from '../../../core/site/check/all';
import { kindOf } from '../../../core/site/kinds';
import { workedAt } from '../../../core/site/line/built';
import { hasJob } from '../../../core/site/robots/fields';
import { told, toldAll } from '../../../core/site/robots/spot/line/told';
import type { Site } from '../../../core/site/types';
import type { Catalog } from '../../library/catalog';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import type { SiteController } from '../controller';
import { outfitted } from '../link/sharing';
import { movedTo } from '../trial/spot';
import type { Aside } from './aside/aside';
import { type Asks, easedAt } from './easing';
import { besides, robotAt, sent, stands } from './stage';

/** What came of it, and what has moved: robots by their keys, places of a line by their ids. */
export interface Came {
  says: string;
  moved: readonly string[];
}

/** The robot that a place is looked for, or the places of a line whose robots may stand better, and how many of these are through. */
export interface Looking {
  at: readonly string[];
  through: number;
}

const still = (says: string): Came => ({ says, moved: [] });
const ended = (text: string): string => (/[.!?]$/.test(text) ? text : `${text}.`), failed = (e: Error): string => ended(`That didn’t work out: ${e.message}`);

export class Places {
  looking: Looking | null = null;
  /** Places of a line where nothing better was found, for the stage as it was then. */
  private readonly best = new WeakMap<Site, Set<string>>();

  constructor(private readonly store: Store<StudioState>, private readonly site: Pick<SiteController, 'change' | 'plant' | 'standings'>, private readonly catalog: () => Catalog | null, private readonly aside: () => Aside, private readonly tell: () => void) {}

  /** Whether it has a job that it could do from another place. */
  can(key: string): boolean {
    const its = robotAt(this.now, key);
    return !!its?.entry && hasJob(its.set) && !!this.catalog();
  }

  /** The places of a line where robots may get to more, as far as is known: units go through all of them, so they are looked at together. */
  get worth(): string[] {
    const best = this.best.get(this.now);
    return this.catalog() ? workedAt(this.site.plant.layout).filter((on) => !best?.has(on) && !this.isAll(on)) : [];
  }

  /** Whether one is looked for now for this robot, alone or with all who work where it does. */
  isFor(key: string): boolean {
    return !!this.looking?.at.some((id) => id === key || id === this.lineOf(key));
  }

  /** The place of a line where a robot works on what is built there. */
  lineOf(key: string): string | null {
    const on = this.now.items.find((i) => i.id === robotAt(this.now, key)?.set?.on);
    return on && kindOf(on.kind)?.stops ? on.id : null;
  }

  /** Puts a robot where it does its job best. At a line that hangs on everybody who works there. */
  async place(key: string): Promise<Came> {
    const on = this.lineOf(key);
    if (on) return this.ease(on);
    const stage = this.stage(), { site, shelf } = stage, before = besides(stage, key), was = robotAt(site, key)?.entry;
    this.look({ at: [key], through: 0 });
    const place = await this.aside().ask('place', { site, key }, shelf).catch((e: Error) => e), its = robotAt(this.now, key);
    this.look(null);
    if (place instanceof Error) return still(failed(place));
    if (typeof place === 'string') return still(ended(`Found no place for it: ${place[0].toLowerCase()}${place.slice(1)}`));
    if (its?.entry !== was || besides(this.stage(), key) !== before) return still('The stage has changed meanwhile, so it stays where it is.');
    if (its && stands(its, place)) return still('It stands at its best place already.');
    this.site.change(movedTo(this.now, key, place));
    return { says: 'It stands where it does its job best now.', moved: [key] };
  }

  /** Puts all who work at these places of a line where they get the most done, each with its things. */
  async ease(...ons: string[]): Promise<Came> {
    const { plant: { layout } } = this.site, { library } = this.store.state, stage = this.stage(), before = besides(stage), aside = this.aside(), robots = this.site.standings();
    if (ons.every((on) => this.isAll(on))) return still(toldAll(layout, ons));
    this.look({ at: ons, through: 0 });
    const ask: Asks = (site, some, one) => Promise.all(some.map((on) => aside.ask('line', { site: outfitted(site, library), on }, stage.shelf).catch((e: Error) => e).finally(one)));
    const { site, taken, best, isAll, wrong } = await easedAt(this.now, ons, ask, (next) => isNoWorse(next, layout, robots), (through) => this.look({ at: ons, through }));
    this.look(null);
    if (besides(this.stage()) !== before) return still('The stage has changed meanwhile, so everyone stays where they are.');
    const known = this.best.get(this.now) ?? [];
    if (taken.length) this.site.change(site);
    this.best.set(this.now, new Set([...known, ...best.map(({ on }) => on)]));
    if (!taken.length) return still(wrong ? failed(wrong) : 'Found no better places for them.');
    return { says: told(layout, taken, isAll), moved: taken.map(({ on }) => on) };
  }

  /** Whether robots get to all of what is to be done there from where they stand now. */
  private isAll(on: string): boolean {
    const gets = this.site.plant.team.gets(on);
    return gets.length > 0 && gets.every(({ share }) => share === 1);
  }

  private get now(): Site {
    return this.store.state.site;
  }

  private readonly stage = () => sent(this.store.state, this.catalog()!);

  private look(looking: Looking | null): void {
    this.looking = looking;
    this.tell();
  }
}
