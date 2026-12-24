/** Robots built from a base, an arm and a tool: put in the library, changed, and compiled again a moment after the last change. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import type { RobotBuild } from '../../../core/build/recipe';
import { buildTitle, newRobotId, partsEntry } from '../../library/entries';
import type { SavedBuild } from '../../library/storage';
import { catalog } from '../../robots/catalog';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import { persist } from './library-actions';

export class Builds {
  private timer = 0;
  /** The pose so far doesn't suit the robot being changed: it starts from its home, and the camera goes to it. */
  private afresh = false;

  constructor(private readonly store: Store<StudioState>, private readonly rebuild: (afresh: boolean) => void) {}

  /** Puts a new one in the library, and on the stage in place of the robot in control. */
  add(build: RobotBuild, title = buildTitle(build, catalog())): string {
    const id = newRobotId(), { library } = this.store.state;
    this.keep([partsEntry({ id, title, build }, catalog()), ...library], id);
    return id;
  }

  /** Changes the one in control. */
  change(patch: Partial<RobotBuild>): void {
    const now = this.current;
    if (!now) return;
    const build = { ...now.build, ...patch }, keys = Object.keys(patch) as (keyof RobotBuild)[];
    // A name of its own stays; the one made from its parts goes with them.
    this.replace({ ...now, build, title: now.title === buildTitle(now.build, catalog()) ? buildTitle(build, catalog()) : now.title });
    // What it is meant to lift changes nothing on the robot itself.
    if (keys.every((k) => k === 'load')) return;
    this.afresh ||= build.base !== now.build.base || build.arm !== now.build.arm || (build.tool !== now.build.tool && !!armFit(build.arm)?.home);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      const { afresh } = this;
      this.afresh = false;
      this.rebuild(afresh);
    }, 120);
  }

  rename(title: string): void {
    const now = this.current;
    if (now && title.trim()) this.replace({ ...now, title: title.trim() });
  }

  private get current(): SavedBuild | null {
    const { library, activeId } = this.store.state, e = library.find((x) => x.id === activeId);
    return e?.build ? { id: e.id, title: e.title, build: e.build } : null;
  }

  private replace(robot: SavedBuild): void {
    const entry = partsEntry(robot, catalog());
    this.keep(this.store.state.library.map((e) => (e.id === robot.id ? entry : e)));
  }

  private keep(library: StudioState['library'], activeId = this.store.state.activeId): void {
    persist(library);
    this.store.set({ library, activeId });
  }
}
