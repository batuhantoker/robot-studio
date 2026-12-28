/** Panels that are told how the stage is doing, each so many times a second. */
export class Watching {
  private readonly all: { fn: () => void; every: number; since: number }[] = [];

  add(fn: () => void, hz: number): void {
    this.all.push({ fn, every: 1 / hz, since: 0 });
  }

  /** `dt` seconds after the last time. One that fails shows in the console, while the others and the picture go on. */
  tell(dt: number): void {
    for (const w of this.all) {
      w.since += dt;
      if (w.since < w.every) continue;
      w.since = 0;
      try {
        w.fn();
      } catch (e) {
        queueMicrotask(() => {
          throw e;
        });
      }
    }
  }
}
