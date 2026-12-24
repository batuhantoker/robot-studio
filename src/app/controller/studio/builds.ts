/** Robots built from a base, an arm and a tool: put in the library, changed, and compiled again a moment after the last change. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { changed } from '../../../core/build/choices';
import { plainName, recipeText } from '../../../core/build/link';
import type { RobotBuild } from '../../../core/build/recipe';
import { givenName, namesBeside, partsName } from '../../library/build-names';
import { newRobotId, partsEntry } from '../../library/entries';
import { catalog } from '../../robots/catalog';
import type { Store } from '../../state/store';
import type { LibraryEntry, StudioState } from '../../state/types';
import { persist } from './library-actions';

type Built = LibraryEntry & { build: RobotBuild };

export class Builds {
  private timer = 0;
  /** The pose so far doesn't suit the robot being changed: it starts from its home, and the camera goes to it. */
  private afresh = false;

  constructor(private readonly store: Store<StudioState>, private readonly rebuild: (afresh: boolean) => void) {}

  /** Puts a new one in the library, and on the stage in place of the robot in control. */
  add(build: RobotBuild, title = partsName(build, catalog(), namesBeside(this.store.state.library, null))): string {
    const id = newRobotId(), { library } = this.store.state;
    this.keep([partsEntry({ id, title, build }, catalog()), ...library], id);
    return id;
  }

  /** The one in control once more, to be changed without losing it. */
  duplicate(): void {
    const now = this.current, taken = namesBeside(this.store.state.library, null);
    if (now) this.add(now.build, givenName(now.title, now.build, catalog()) ? copyName(now.title, taken) : undefined);
  }

  /** Changes the one in control. */
  change(patch: Partial<RobotBuild>): void {
    const now = this.current;
    if (!now) return;
    const build = changed(now.build, patch);
    if (recipeText(build) === recipeText(now.build)) return;
    const was = now.build;
    // What it is meant to lift changes nothing on the robot itself. A new entry would load it again.
    if (recipeText({ ...build, load: was.load }) === recipeText(was)) {
      now.build = build;
      this.keep([...this.store.state.library]);
      return;
    }
    // A name of its own stays; the one made from its parts goes with them.
    const title = givenName(now.title, was, catalog()) ?? partsName(build, catalog(), namesBeside(this.store.state.library, now.id));
    this.replace(now, title, build);
    this.afresh ||= build.base !== was.base || build.arm !== was.arm || (build.tool !== was.tool && !!armFit(build.arm)?.home);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      const { afresh } = this;
      this.afresh = false;
      // Another one picked meanwhile loads by itself, and so does this one when it is picked again.
      if (this.store.state.activeId === now.id) this.rebuild(afresh);
    }, 120);
  }

  rename(title: string): void {
    const now = this.current, name = plainName(title);
    if (!now || !name || name === now.title) return;
    now.title = name;
    this.keep([...this.store.state.library]);
  }

  private get current(): Built | null {
    const { library, activeId } = this.store.state, e = library.find((x) => x.id === activeId);
    return e?.build ? (e as Built) : null;
  }

  private replace(robot: Built, title: string, build: RobotBuild): void {
    const entry = partsEntry({ id: robot.id, title, build }, catalog());
    this.keep(this.store.state.library.map((e) => (e.id === robot.id ? entry : e)));
  }

  private keep(library: StudioState['library'], activeId = this.store.state.activeId): void {
    persist(library);
    this.store.set({ library, activeId });
  }
}

/** "Porter copy", and "Porter copy 2" for a copy of either. */
function copyName(title: string, taken: string[]): string {
  const first = title.replace(/ copy( \d+)?$/, '');
  for (let i = 1; ; i++) {
    const name = `${first} copy${i > 1 ? ` ${i}` : ''}`;
    if (!taken.includes(name)) return name;
  }
}
