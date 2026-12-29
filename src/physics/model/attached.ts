/** Several robots compiled into one model: whose each body is, and the names an attached one has on its own. */
import type { ModelHandle } from './handle';

/** What finding things by name takes. */
export type Named = Pick<ModelHandle, 'model' | 'name' | 'id' | 'shown'>;

export interface ModelRobot {
  /** Its first body; 0 for the robot the others are attached to. */
  root: number;
  /** What `<attach>` put before each of its names. */
  prefix: string;
}

export const ALONE: ModelRobot = { root: 0, prefix: '' };

export const ownName = (r: ModelRobot, name: string): string => (name.startsWith(r.prefix) ? name.slice(r.prefix.length) : name);

/** For each body the index of its robot: the one it hangs from. Bodies come after their parents. */
export function ownersOf(bodies: { id: number; parent: number }[], robots: ModelRobot[]): number[] {
  const out: number[] = [];
  for (const b of bodies) {
    const starts = robots.findIndex((r) => r.root === b.id);
    out[b.id] = starts >= 0 ? starts : out[b.parent] ?? 0;
  }
  return out;
}

/** The model as an attached robot's own tables know it; what isn't that robot's has no name. */
export const attachedAs = (h: Named, prefix: string): Named => (!prefix ? h : {
  model: h.model,
  shown: h.shown,
  name: (type, id) => {
    const name = h.name(type, id);
    return name.startsWith(prefix) ? name.slice(prefix.length) : '';
  },
  id: (type, name) => h.id(type, prefix + name),
});
