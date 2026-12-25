/** "Click it on the stage": naming another thing by a click on it. */
import type { Desk } from '../desk';

type Fits = (id: string) => boolean;

/** What this part asks of the desk besides, and does without while it isn't there. */
export interface Pointing {
  /** The next click on the stage answers, null when it is given up; may give back how to give it up. */
  choose?(fits: Fits, then: (id: string | null) => void): void | (() => void);
  /** A thin outline round a thing while something in the panel that names it is pointed at. */
  point?(id: string | null): void;
}

/** Until the stage itself can be asked: what is picked next is the answer, and what was picked before is picked again. */
function byPicking({ store, site }: Desk, fits: Fits, then: (id: string | null) => void): () => void {
  const was = store.state.picked, off = store.on(['picked'], ({ picked: [id] }) => {
    off();
    site.pick(...was);
    then(id && fits(id) ? id : null);
  });
  return off;
}

/** Asks for a click on something that fits. Gives back how to give up; nothing is answered then. */
export function choose(desk: Desk & Pointing, fits: Fits, then: (id: string | null) => void): () => void {
  let asked = true;
  const answer = (id: string | null) => asked && ((asked = false), then(id)), stop = desk.choose ? desk.choose(fits, answer) : byPicking(desk, fits, answer);
  return () => {
    asked = false;
    stop?.();
  };
}
