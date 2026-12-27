/** Answers one question off the main thread. */
import { goesBy } from '../../../library/catalog';
import type { Shelf } from '../../trial/open';
import { type Answers, answers } from './answers';

export interface Question {
  ask: keyof Answers;
  of: never;
  shelf: Shelf;
}
/** The answer, or what went wrong. */
export type Answer = { gives: unknown } | { fails: string };

const scope = self as unknown as { onmessage: ((e: MessageEvent<Question>) => void) | null; postMessage(answer: Answer): void };
scope.onmessage = ({ data: { ask, of, shelf } }) => {
  goesBy(shelf);
  void answers[ask](of, shelf).then((gives) => scope.postMessage({ gives }), (e: Error) => scope.postMessage({ fails: e.message }));
};
