/** Questions that take a while, each in a worker of its own: what robots take of the memory is only given back with it. */
import type { Shelf } from '../../trial/open';
import type { Asks } from './answers';
import type { Answer } from './worker';

type Beside = Pick<Worker, 'postMessage' | 'terminate'> & { onmessage: ((e: MessageEvent<Answer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };

interface Waiting {
  question: { ask: keyof Asks; of: unknown; shelf: Shelf };
  /** Its turn has come, and so much of it is done. */
  begins?(): void;
  tells?(share: number): void;
  done(gives: unknown): void;
  fail(e: Error): void;
}

/** The page and its robots need the rest of the computer. */
const room = (): number => Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 4)));

export class Aside {
  private readonly waiting: Waiting[] = [];
  private readonly busy = new Set<Beside>();

  constructor(private readonly make: () => Beside = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }), private readonly many = room()) {}

  /** In turn. It never comes back once `stop` was called. */
  ask<K extends keyof Asks>(ask: K, of: Asks[K]['of'], shelf: Shelf, begins?: () => void, tells?: (share: number) => void): Promise<Asks[K]['gives']> {
    return new Promise((done, fail) => {
      this.waiting.push({ question: { ask, of, shelf }, begins, tells, done: done as Waiting['done'], fail });
      this.next();
    });
  }

  stop(): void {
    this.waiting.length = 0;
    for (const w of this.busy) w.terminate();
    this.busy.clear();
  }

  private next(): void {
    const its = this.busy.size < this.many && this.waiting.shift();
    if (!its) return;
    const worker = this.make(), ends = (say: () => void) => {
      worker.terminate();
      // One that was stopped has nothing more to say.
      if (!this.busy.delete(worker)) return;
      say();
      this.next();
    };
    this.busy.add(worker);
    worker.onmessage = ({ data }) => 'share' in data ? its.tells?.(data.share) : ends(() => ('fails' in data ? its.fail(new Error(data.fails)) : its.done(data.gives)));
    worker.onerror = (e) => ends(() => its.fail(new Error(e.message || 'It stopped')));
    worker.postMessage(its.question);
    its.begins?.();
  }
}
