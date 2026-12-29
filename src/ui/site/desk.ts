/** What the parts of the Stage tab work with. */
import type { Trials } from '../../app/site/compare/trials';
import type { SiteController } from '../../app/site/controller';
import type { Editing } from '../../app/site/edit/editing';
import type { Store } from '../../app/state/store';
import type { StudioState } from '../../app/state/types';
import type { Vec3 } from '../../core/math/linear/vec';
import type { Side } from '../../core/site/ready/lay';
import type { Settings, Site, Spot } from '../../core/site/types';
import type { SceneControls } from '../stage/scene-robots/controls';
import type { Say } from '../widgets/note';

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
  /** What is pointed at and in hand on the stage itself. */
  editing: Editing;
  /** The robots that stand there: their names, what they do, and adding one. */
  robots: SceneControls;
  /** What can be tried out beside the stage: other arms, and other places for a robot. */
  trials: Trials;
  /** Open a copy of a ready-made stage: with the robots that work there, and in the middle of its work. */
  start(site: Site): void;
  /** Put a new thing on the stage where the user looks, and pick it. */
  add(kind: string, set?: Settings): void;
  /** Take a new thing in hand, which goes along with the pointer until it is let go. */
  carry(kind: string): Carry;
  /** The next click on a thing that fits answers, null when it is given up; gives back how to give it up. */
  choose(fits: (id: string) => boolean, then: (id: string | null) => void): () => void;
  /** A thin line round a thing on the stage while the panel speaks of it. */
  point(id: string | null): void;
  /** A red line round things that are in each other's way, and round nothing else. */
  blame(ids: readonly string[]): void;
  /** Glide along to things that are out of view; without any, all of the stage comes into view. */
  see(...ids: string[]): void;
  /** Glide along to where the robots of the stage work, and round it to the side to see them from, if there is one. */
  seeWork(from?: Side): void;
  /** What has the keys of the stage while it has the focus. */
  stage: HTMLElement;
  /** Bring things, or everything, into view. */
  show(...ids: string[]): void;
  /** The client pixel a point of the stage is drawn at, null behind the camera. */
  pixel(p: Vec3): { x: number; y: number } | null;
  onFrame(fn: () => void): void;
  /** The middle of the view on the floor, turned to the right of the picture. */
  middle(): Spot;
  /** Say something for a few seconds at the foot of the stage, with one thing to do about it. */
  note: Say;
  /** Copy a link to the stage: true once it is on the clipboard. Says what there is to say about it, else `done`; when the browser refuses, the link shows, to be copied by hand. */
  share(done?: string): Promise<boolean>;
}
