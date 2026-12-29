/** What those who only walk by keep away from where there is another way: robots with a place of their own, and where people work. */
import type { Layout } from '../../../layout';
import type { Spot } from '../../../types';
import { standsOf } from '../../jobs/stands';
import type { Disc } from '../../ways/floor';
import type { Walker } from '../walker';
import { type Someone, others } from './crowd';

/** So far from the middle of a robot, and from where somebody stands who works (m). */
const ARM = 1.6, WORK = 0.6;

/** Trucks are robots to people too, but they come and go. */
export const armsOn = (now: Walker): Someone[] => others(now).filter((o) => o.what === 'robot' && !now.around.layout.items.has(o.id.split(' ')[0]));

const kept = new WeakMap<Layout, readonly Spot[]>();

/** Where people work at something, or take things from and bring them to. */
export function workOn(layout: Layout): readonly Spot[] {
  let all = kept.get(layout);
  if (!all) {
    const things = new Set([...layout.items.values()].flatMap(({ kind, it: { set } }) => (kind.group === 'people' ? ['at', 'from', 'to'].map((k) => String(set[k])) : [])));
    kept.set(layout, (all = [...things].flatMap((id) => { const p = layout.items.get(id); return p ? standsOf(p) : []; })));
  }
  return all;
}

export const keepsOff = (now: Walker): Disc[] => (now.m.strolls ? [...armsOn(now).map(({ x, y }) => ({ x, y, r: ARM })), ...workOn(now.around.layout).map(({ x, y }) => ({ x, y, r: WORK }))] : []);
