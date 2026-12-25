/** What goes along with the Stage mode: begun on entering it, taken back on leaving. */
import type { Store } from '../../app/state/store';
import type { Mode } from '../../app/state/types';

/** `enter` gets the state it finds, and gives back what to do on leaving. */
export function whileStaging<S extends { mode: Mode }>(store: Store<S>, enter: (s: S) => () => void): void {
  let leave: (() => void) | null = null;
  const follow = (s: S) => {
    if ((s.mode === 'stage') === !!leave) return;
    const last = leave;
    leave = last ? null : enter(s);
    last?.();
  };
  store.on(['mode'], follow);
  follow(store.state);
}
