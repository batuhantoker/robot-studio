/** Robots built from a base, an arm and a tool: put in the library, changed, and compiled again a moment after the last change. */
import { armFit } from '../../../cad/assembly/mjcf/mounts';
import { changed } from '../../../core/build/choices';
import { plainName, recipeText } from '../../../core/build/link';
import type { RobotBuild } from '../../../core/build/recipe';
import { givenName, namesBeside, partsName } from '../../library/build-names';
import { newRobotId, partsEntry } from '../../library/entries';
import { catalog } from '../../robots/catalog';
import type { Store } from '../../state/store';
import type { LibraryEntry, SceneRobot, StudioState } from '../../state/types';
import { persist } from './library-actions';

type Built = LibraryEntry & { build: RobotBuild };

export class Builds {
  private timer = 0;
  /** The robot with other parts, until it has loaded: no pose so far suits it, so it starts from its home, and the camera goes to it. */
  private afresh: string | null = null;

  constructor(private readonly store: Store<StudioState>, private readonly rebuild: (afresh: boolean) => void) {
    // With a change still to come, what has loaded is a robot in between.
    store.on(['sessionVersion'], () => !this.timer && (this.afresh = null));
    // Left before it has loaded, it was parked in the pose it had with its old parts.
    store.on(['activeKey'], () => this.afresh && this.forgetPoses(this.afresh));
  }

  startsAfresh(id: string): boolean {
    return this.afresh === id;
  }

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
    const was = now.build, build = changed(was, patch), same = recipeText(build) === recipeText(was);
    // The same part again is another try, after one that failed.
    if (same && build.purpose === was.purpose && !this.store.state.draftError) return;
    // What it is for and meant to lift changes nothing on the robot itself. A new entry would load it again.
    if ((!same || build.purpose !== was.purpose) && recipeText({ ...build, load: was.load }) === recipeText(was)) {
      now.build = build;
      this.keep([...this.store.state.library]);
      return;
    }
    // A name of its own stays; the one made from its parts goes with them.
    const title = givenName(now.title, was, catalog()) ?? partsName(build, catalog(), namesBeside(this.store.state.library, now.id));
    if (build.base !== was.base || build.arm !== was.arm || (build.tool !== was.tool && armFit(build.arm)?.home)) {
      this.afresh = now.id;
      this.forgetPoses(now.id);
    }
    this.replace(now, title, build);
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => {
      this.timer = 0;
      // Another one picked meanwhile loads by itself, and so does this one when it is picked again.
      if (this.store.state.activeId === now.id) this.rebuild(this.startsAfresh(now.id) || !this.store.state.sessionVersion);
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

  /** Where it stands beside the robot in control. */
  private forgetPoses(id: string): void {
    const { scene, activeKey } = this.store.state, stale = (r: SceneRobot) => r.entryId === id && r.key !== activeKey && !!r.parked;
    if (scene.some(stale)) this.store.set({ scene: scene.map((r) => (stale(r) ? { ...r, parked: null } : r)) });
  }

  private replace(robot: Built, title: string, build: RobotBuild): void {
    const entry = partsEntry({ id: robot.id, title, build }, catalog());
    this.store.set({ draftError: null });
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
