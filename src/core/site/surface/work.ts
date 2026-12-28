/** A part that is worked on all over: what it got so far, what is being done to it, and when the next one comes. */
import type { Now } from '../run/behaviour';
import { type Stroke, coated } from './coat';
import { type Does, ORDER } from './finishes';
import { type Patch, countOf } from './patch';

/** One thing that was done to a part: how long that took (s), and which share of the part has enough of it. */
export interface Did {
  does: Does;
  took: number;
  share: number;
}

export interface Work {
  /** The number of the part, from 1. */
  n: number;
  /** It is there to be worked on, or is being changed for the next one, and since when (s). */
  is: 'there' | 'goes' | 'comes';
  t: number;
  /** What is done to it now, and what is done with. */
  job: Does | '';
  past: Did[];
  /** The same of the one before it, and the time from when that came to when this one did (s). */
  last: { past: Did[]; took: number } | null;
  /** What each of its dots got, and how many of them have enough of it. */
  coats: Partial<Record<Does, number[]>>;
  done: Partial<Record<Does, number>>;
  /** For so long it has got nothing (s), and how often anything about its looks has changed. */
  still: number;
  changes: number;
}

/** Nobody is at work on it when it has got nothing for so long (s). */
export const QUIET = 5;
/** When it is done it stands there for a moment, and then goes, as the next one comes, within so long (s). */
const STANDS = 1.5, FADES = 0.8;

export const newWork = (n = 1): Work => ({ n, is: 'there', t: 0, job: '', past: [], last: null, coats: {}, done: {}, still: QUIET, changes: 0 });

/** Another one in its place. */
export const renewed = (m: Work): void => void Object.assign(m, newWork(m.n + 1), { changes: m.changes + 1 });

/** How much of it can be seen, 0 to 1, where it takes `every` so many seconds to change it. */
export const seen = ({ is, t }: Work, every: number): number =>
  Math.min(1, Math.max(0, is === 'there' ? 1 : is === 'goes' ? 1 - (t - STANDS) / FADES : 1 - (every - t) / FADES));

/** The share of it that has enough of something. */
export const shareOf = ({ done }: Work, patch: Patch, does: Does): number => (done[does] ?? 0) / countOf(patch);

/** With every step: what is next once all who do the same to it are through with it, and the next part after `every` so many seconds. */
export function goesOn(now: Now<unknown, Work>, patch: Patch, every: number): void {
  const { m, dt, id, around } = now;
  if (m.is === 'there' && !m.t) around.comes(id);
  m.t += dt;
  m.still += dt;
  if (m.is === 'comes' && m.t >= every) [m.is, m.t] = ['there', 0];
  if (m.is === 'goes' && m.t >= every / 2) {
    const { t, last } = m;
    renewed(m);
    [m.is, m.t, m.last] = ['comes', t, last];
  }
  if (m.is !== 'there' || !m.t) return;
  const crew = around.crew(id), left = ORDER.filter((does) => !m.past.some((d) => d.does === does) && crew.some((c) => c.does === does));
  const isThrough = (does: Does): boolean => { const all = crew.filter((c) => c.does === does && c.gets); return all.length > 0 && all.every((c) => c.through === m.n); };
  while (left.length && isThrough(left[0])) {
    const does = left.shift()!;
    m.past.push({ does, took: m.t - m.past.reduce((sum, { took }) => sum + took, 0), share: shareOf(m, patch, does) });
  }
  if ((left[0] ?? '') !== m.job) [m.job, m.still] = [left[0] ?? '', QUIET];
  if (m.job) m.coats[m.job] ??= Array.from({ length: countOf(patch) }, () => 0);
  if (m.job || !m.past.length) return;
  [m.is, m.t, m.last] = ['goes', 0, { past: m.past, took: m.t + every }];
  around.goes(id);
}

/** A tool goes over it, as it is seen from there; false when that does nothing to it. */
export function gets({ m, dt }: Pick<Now<unknown, Work>, 'm' | 'dt'>, patch: Patch, stroke: Stroke): boolean {
  const { does } = stroke.finish, got = m.job === does && m.coats[does];
  if (!got) return false;
  const { hits, more } = coated(patch, got, stroke, dt);
  if (!hits) return false;
  m.done[does] = (m.done[does] ?? 0) + more;
  [m.still, m.changes] = [0, m.changes + 1];
  return true;
}
