/** Every site there was on the way to this one, for undo and redo. */
import type { Site } from '../types';

export interface History {
  past: readonly Site[];
  now: Site;
  ahead: readonly Site[];
}

const MOST = 200;

export const begin = (now: Site): History => ({ past: [], now, ahead: [] });

export const did = (h: History, now: Site): History => (now === h.now ? h : { past: [...h.past, h.now].slice(-MOST), now, ahead: [] });

export const undone = ({ past, now, ahead }: History): History | null =>
  past.length ? { past: past.slice(0, -1), now: past.at(-1)!, ahead: [now, ...ahead] } : null;

export const redone = ({ past, now, ahead }: History): History | null =>
  ahead.length ? { past: [...past, now], now: ahead[0], ahead: ahead.slice(1) } : null;
