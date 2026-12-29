/** How big a thing is, in as few characters as a row has room for: "2.5 m", "90°", "3 bays". */
import { Vector3 } from 'three';
import type { Kind, Made } from '../../../core/site/kind';
import { isUsed } from '../../../core/site/kinds';
import type { Placed } from '../../../core/site/layout';
import type { Path, Settings } from '../../../core/site/types';
import { extent } from '../../../scene/site/extent';

const metres = (v: number): string => String(+v.toFixed(v < 10 ? 2 : 1));

const along = (path: Path): number => path.reduce((sum, [x, y], i) => sum + (i ? Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) : 0), 0);

/** How many bays or layers it has, when it is something that is counted. */
function counted({ fields }: Kind, set: Settings): string {
  for (const [key, f] of Object.entries(fields)) {
    const n = Number(set[key]);
    if (f.type !== 'number' || f.unit || key === 'look' || !n || !isUsed(f.when, set)) continue;
    return `${n} ${n === 1 ? f.label.toLowerCase().replace(/s$/, '') : f.label.toLowerCase()}`;
  }
  return '';
}

/** What the user has chosen, in the words of the choice. */
function chosen({ fields }: Kind, set: Settings, key: string): string {
  const f = fields[key];
  return f?.type === 'choice' ? f.options.find(([o]) => o === set[key])?.[1] ?? '' : '';
}

/** Worked out once for as long as the thing stays as it is. */
const known = new WeakMap<Made, string>();

export function sizeOf({ kind, it }: Pick<Placed, 'kind' | 'it'>): string {
  const size = known.get(it) ?? measured(kind, it);
  known.set(it, size);
  return size;
}

function measured(kind: Kind, it: Made): string {
  const { set, path } = it, m = (key: string) => (kind.fields[key]?.type === 'number' ? Number(set[key]) : 0);
  if (path.length) return `${metres(along(path))} m`;
  const short = counted(kind, set) || chosen(kind, set, 'angle') || chosen(kind, set, 'size'), long = m('length'), wide = m('depth') || m('width');
  if (short) return short;
  if (long && wide && kind.group !== 'belts') return `${metres(long)} × ${metres(wide)} m`;
  if (long || wide) return `${metres(long || wide)} m`;
  if (m('height')) return `${metres(m('height'))} m high`;
  const { x, y } = extent(kind.solids(it).filter((s) => !s.beyond)).getSize(new Vector3());
  return `${metres(Math.max(x, y))} × ${metres(Math.min(x, y))} m`;
}
