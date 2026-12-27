/** Answers one question off the main thread. */
import type { Catalog } from '../../../library/catalog';
import { type Answers, answers } from './answers';

export interface Question {
  ask: keyof Answers;
  of: never;
  catalog: Catalog;
}
/** The answer, or what went wrong. */
export type Answer = { gives: unknown } | { fails: string };

const scope = self as unknown as { onmessage: ((e: MessageEvent<Question>) => void) | null; postMessage(answer: Answer): void };
scope.onmessage = ({ data: { ask, of, catalog } }) => void answers[ask](of, catalog).then((gives) => scope.postMessage({ gives }), (e: Error) => scope.postMessage({ fails: e.message }));
