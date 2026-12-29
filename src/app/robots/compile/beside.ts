/** Robots compiled in workers, each with a MuJoCo of its own. That takes up to ten times what the robot does, and memory once taken only goes with the worker. */
import type { Robots } from './files';
import type { Answer } from './worker';

type Bench = Pick<Worker, 'postMessage' | 'terminate'> & { onmessage: ((e: MessageEvent<Answer>) => void) | null; onerror: ((e: ErrorEvent) => void) | null };

interface Job {
  robots: Robots;
  whose: string;
  /** With null when no worker could do it, whatever the robot is like. */
  done(bytes: Uint8Array | null): void;
  fail(e: Error): void;
}

/** So long a worker waits for the next change to a robot it had before (ms): the meshes are still there, so another tool is on in a tenth of the time. */
const STAYS = 20_000;

/** The page needs the rest of the computer, and a phone has no memory for two. */
const room = (): number => Math.max(1, Math.min(3, Math.floor((navigator.hardwareConcurrency || 4) / 4)));

export class Beside {
  private readonly waiting: Job[] = [];
  /** Which robot each worker has. */
  private readonly benches = new Map<Bench, string>();
  private readonly free = new Map<Bench, ReturnType<typeof setTimeout>>();
  private readonly met = new Set<string>();

  constructor(
    private readonly make: () => Bench = () => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }),
    private readonly many = room(),
    private readonly stays = STAYS,
  ) {}

  /** The model as MuJoCo saves it; null when there was no way to compile it here. */
  compile(robots: Robots): Promise<Uint8Array | null> {
    return new Promise((done, fail) => {
      this.waiting.push({ robots, whose: [...robots.files.keys()].join(), done, fail });
      this.next();
    });
  }

  private next(): void {
    const [job] = this.waiting, bench = job && this.benchFor(job.whose);
    if (!bench) return;
    this.waiting.shift();
    const again = this.met.has(job.whose), ends = (stays: boolean, say: () => void) => {
      if (stays) this.free.set(bench, setTimeout(() => this.clear(bench), this.stays));
      else this.clear(bench);
      say();
      this.next();
    };
    this.met.add(job.whose);
    bench.onmessage = ({ data }) => ends(again, () => ('fails' in data ? job.fail(new Error(data.fails)) : job.done(data.gives)));
    bench.onerror = () => ends(false, () => job.done(null));
    bench.postMessage(job.robots);
  }

  /** One that had this robot before, or a new one; null while all are busy. */
  private benchFor(whose: string): Bench | null {
    const free = [...this.free.keys()], same = free.find((b) => this.benches.get(b) === whose);
    if (same) {
      clearTimeout(this.free.get(same));
      this.free.delete(same);
      return same;
    }
    if (this.benches.size >= this.many) {
      if (!free.length) return null;
      this.clear(free[0]);
    }
    const bench = this.make();
    this.benches.set(bench, whose);
    return bench;
  }

  private clear(bench: Bench): void {
    clearTimeout(this.free.get(bench));
    this.free.delete(bench);
    this.benches.delete(bench);
    bench.terminate();
  }
}
