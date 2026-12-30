/** What can come next at a free end of a line, or before it. */
import type { Kind } from '../../kind';
import { kindOf, made } from '../../kinds';
import type { Layout } from '../../layout';
import type { Settings } from '../../types';
import { FULL } from '../place';
import { type End, freeEnds } from './ends';
import { type Asked, type Landed, atEnd, fullNote } from './where';

export interface Choice {
  kind: string;
  label: string;
  set?: Settings;
}

export interface Followers {
  title: string;
  all: Choice[];
  /** The one that is marked beforehand. */
  likely: number;
}

/** In the order they are offered: what is most used first, the end of the line last. */
const STRIP: readonly (string | Choice)[] = [
  'belt', 'rollers', { kind: 'curve', label: 'Curve left', set: { side: 'left' } }, { kind: 'curve', label: 'Curve right', set: { side: 'right' } }, 'slope', 'merge', 'split', 'sorter',
  'mill', 'lathe', 'press', 'sealer', 'inspection', 'outfeed', 'infeed', 'station', 'tunnel', 'lineend', 'linestart',
];

/** The end that is asked for, else the one a line goes on from first. */
const endAt = (layout: Layout, id: string, port?: string): End | undefined => freeEnds(layout, id).find((e) => port === undefined || e.port === port);

/** A machine stands beside the end of a conveyor, but not of a line that something is built on. Conveyors join it; past a machine that is emptied by hand they are only those one can set things down on. */
function fits(kind: Kind, to: End): boolean {
  if (!kind.ports) return kind.group === 'machines' && !!kind.stands && !!to.port && !to.line;
  return kind.ports(made(kind, { set: {} })).some((p) => p.way !== to.way && p.line === to.line) && (!!to.port || !!kind.stands);
}

const same = (a: Choice, b: Choice): boolean => a.kind === b.kind && JSON.stringify(a.set ?? {}) === JSON.stringify(b.set ?? {});

/** What fits a free end of an item, the first one if none is named; nothing when it has none, or the stage is full. `last` is what was chosen the last time, and is marked if it fits here too. */
export function followers(layout: Layout, id: string, port?: string, last?: Choice): Followers {
  const to = endAt(layout, id, port), title = to?.way === 'in' ? 'What comes before?' : 'What comes next?';
  const all = !to || layout.site.items.length >= FULL ? [] : STRIP.flatMap((s): Choice[] => {
    const kind = kindOf(typeof s === 'string' ? s : s.kind);
    return kind && fits(kind, to) ? [typeof s === 'string' ? { kind: kind.id, label: kind.label } : s] : [];
  });
  return { title, all, likely: Math.max(0, all.findIndex((c) => last && same(c, last))) };
}

/** The site with a choice put at a free end. `asked` says on which side of a line a machine is out of the user's way, and what stands about. */
export function followed(layout: Layout, id: string, port: string | undefined, { kind, set }: Choice, asked: Partial<Pick<Asked, 'view' | 'robots'>> = {}): Landed {
  const { site } = layout, known = kindOf(kind), to = endAt(layout, id, port);
  if (site.items.length >= FULL) return { site, id: '', note: fullNote };
  return (known && to && atEnd(layout, known, to, { view: { x: 0, y: 0, yaw: 0 }, robots: new Map(), ...asked }, set)) || { site, id: '' };
}
