/** Robots that are the same are compiled once: what came of it is kept for as long as one of them is there. */
import type { Robots } from './files';

const text = new TextDecoder();

/** What a robot is compiled from. Meshes with the same name and size are the same, only the XML is ever rewritten. */
const nameOf = ({ files, entry }: Robots): string => [entry, ...[...files].flatMap(([id, its]) =>
  [...its].map(([path, bytes]) => `${id}/${path} ${bytes.length} ${path.endsWith('.xml') ? text.decode(bytes) : ''}`))].join('\n');

export class Same<T extends object> {
  private readonly coming = new Map<string, Promise<T | null>>();
  private readonly there = new Map<string, WeakRef<T>>();

  /** What was made of these before, or what `make` gives now. Whoever gets it holds on to it as long as the robot is there. */
  of(robots: Robots, make: () => Promise<T | null>): Promise<T | null> {
    for (const [name, ref] of this.there) if (!ref.deref()) this.there.delete(name);
    const name = nameOf(robots), known = this.there.get(name)?.deref(), now = this.coming.get(name);
    if (known) return Promise.resolve(known);
    if (now) return now;
    const mine = make().then((made) => {
      if (made) this.there.set(name, new WeakRef(made));
      return made;
    }).finally(() => this.coming.delete(name));
    this.coming.set(name, mine);
    return mine;
  }
}
