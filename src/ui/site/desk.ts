/** What the parts of the Stage tab work with. */
import type { SiteController } from '../../app/controller/site/controller';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import type { Settings } from '../../core/site/types';
import type { Say } from '../shell/note';
import type { SceneControls } from '../stage/scene-robots/controls';

/** A card on its way to the stage, told where the pointer is, in client pixels and also while that is over a panel. */
export interface Carry {
  move(x: number, y: number): void;
  drop(x: number, y: number): void;
  /** Put back: nothing is added. It can come before the first move. */
  cancel(): void;
}

export interface Desk {
  store: Store<StudioState>;
  site: SiteController;
  /** The robots that stand there: their names, what they do, and adding one. */
  robots: SceneControls;
  /** Put a new thing on the stage where the user looks, and pick it. */
  add(kind: string, set?: Settings): void;
  /** Take a new thing in hand, which goes along with the pointer until it is let go. */
  carry(kind: string): Carry;
  /** Bring things, or everything, into view. */
  show(...ids: string[]): void;
  /** Say something for a few seconds at the foot of the stage, with one thing to do about it. */
  note: Say;
  /** Copy a link to the stage: true once it is on the clipboard. Says what there is to say about it, else `done`; when the browser refuses, the link shows, to be copied by hand. */
  share(done?: string): Promise<boolean>;
}
