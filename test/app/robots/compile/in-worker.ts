/** The worker that compiles robots, run right here: it answers as it would from beside the page. */
import { afterAll, beforeAll, vi } from 'vitest';
import type { Robots } from '@/app/robots/compile/files';
import type { Answer, Compiled } from '@/app/robots/compile/worker';

const asked: { onmessage?: (e: { data: Robots }) => void; postMessage: (a: Answer) => void } = { postMessage: () => {} };

export const inWorker = (robots: Robots) => new Promise<Compiled>((done, fail) => {
  asked.postMessage = (a) => ('fails' in a ? fail(new Error(a.fails)) : done(a.gives));
  asked.onmessage!({ data: robots });
});

export function workerHere(): void {
  beforeAll(async () => {
    vi.stubGlobal('self', asked);
    await import('@/app/robots/compile/worker');
  });
  afterAll(() => void vi.unstubAllGlobals());
}
