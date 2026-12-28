/** Whether the robot in control does its job on the stage: looking at it in any mode leaves it at work, moving it by hand takes it off that until it is sent back. */
import { attainable } from '../../robots/session';
import { entering } from '../../stage/others/parked';
import type { Store } from '../../state/store';
import type { Mode, StudioState } from '../../state/types';
import type { Studio } from '../../studio/studio';

type S = Store<StudioState>;

/** Somebody moves it by hand: one at its work stops as it is seen. */
export function takes(store: S): void {
  if (store.state.duty === 'on') store.set({ duty: 'off' });
}

export function sendsBack(store: S): void {
  if (store.state.duty === 'off') store.set({ duty: 'on', contact: null });
}

/** Whether it plays itself, and not only the others. */
export const isPlaying = ({ playing, duty }: Pick<StudioState, 'playing' | 'duty'>): boolean => playing && duty !== 'on';

/** Play or pause what it does in a mode; one at its work is taken off that, and starts. */
export function plays(store: S, mode: Mode = store.state.mode, playing = !isPlaying(store.state)): void {
  takes(store);
  store.set({ mode, playing });
}

/** The user takes it into their hands, in the mode they look at it in: what there is to watch in that starts. */
export function takesOver(store: S): void {
  takes(store);
  store.set(entering(store.state, store.state.mode));
}

/** Before anything else hears of it: whoever steers it begins where it is seen. */
export function bindDuty(studio: Studio): void {
  const { store, bus } = studio;
  let was = store.state.duty;
  store.on(['duty'], ({ duty }) => {
    const seen = bus.latest, isLeft = was === 'on';
    was = duty;
    if (isLeft && seen && seen.session === studio.session) store.set({ q: attainable(seen.session, seen.q) });
  });
  // Another robot in its place gets to work.
  store.on(['activeId'], () => sendsBack(store));
}

/** After everything else: whoever steered it in the mode before has let go of it by then. */
export function bindBackToWork(store: S): void {
  store.on(['mode'], ({ mode }) => mode === 'stage' && sendsBack(store));
}
