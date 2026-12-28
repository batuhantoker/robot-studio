/** The builder's edits: checked, kept in the library, and the robot rebuilt a moment after the last one. */
import { misplacedJoint } from '../../../core/robot/joints/placement';
import { parseRobot } from '../../../core/robot/schema/parse';
import type { Raw } from '../../../ui/builder/edit';
import type { RobotSession } from '../../robots/session';
import { untooled } from '../../stage/scene';
import type { Store } from '../../state/store';
import type { StudioState } from '../../state/types';
import { specEntry } from '../entries';
import { addMine, persist } from './actions';

export class Drafts {
  private rebuildTimer = 0;

  constructor(private readonly store: Store<StudioState>, private readonly session: () => RobotSession | null, private readonly rebuild: (resized: boolean) => void) {}

  /** Validate a builder edit; presets fork into "My robots" on their first change. */
  commitDraft(raw: Raw): void {
    let spec;
    try {
      spec = parseRobot(raw);
    } catch (e) {
      this.store.set({ draftError: (e as Error).message });
      return;
    }
    const misplaced = misplacedJoint(spec);
    if (misplaced) {
      this.store.set({ draftError: misplaced });
      return;
    }
    const entry = this.store.state.library.find((e) => e.id === this.store.state.activeId);
    if (entry?.group !== 'mine') {
      addMine(this.store, spec, undefined, untooled(this.store.state));
      return;
    }
    const library = this.store.state.library.map((e) => (e.id === entry.id ? specEntry(e.id, 'mine', spec, e.twin) : e));
    // Only a new or removed link changes the robot's size enough to move the camera for, and one still loading has yet to be framed.
    const now = this.session(), resized = now?.id !== entry.id || spec.links.length !== now.spec?.links.length;
    persist(library);
    this.store.set({ library, draft: spec, draftError: null, ...untooled(this.store.state) });
    clearTimeout(this.rebuildTimer);
    this.rebuildTimer = window.setTimeout(() => this.rebuild(resized), 120);
  }
}
