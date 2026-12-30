/** Answers one question off the main thread. */
import { goesBy } from '../../../library/catalog';
import type { Shelf } from '../../trial/open';
import { type Answers, answers } from './answers';

export interface Question {
  ask: keyof Answers;
  of: never;
  shelf: Shelf;
}
/** The answer, or what went wrong; and before that how much of it is done. */
export type Answer = { gives: unknown } | { fails: string } | { share: number };

const scope = self as unknown as { onmessage: ((e: MessageEvent<Question>) => void) | null; postMessage(answer: Answer): void };
scope.onmessage = ({ data: { ask, of, shelf } }) => {
  goesBy(shelf);
  let told = 0;
  const tells = (share: number) => { const now = Math.floor(100 * share) / 100; if (now > told) scope.postMessage({ share: (told = now) }); };
  void answers[ask](of, shelf, tells).then((gives) => scope.postMessage({ gives }), (e: Error) => scope.postMessage({ fails: e.message }));
};
