/** A setting of a thing, as a row: its label, and what sets it. */
import type { Field } from '../../../../core/site/kind';
import type { Setting, Settings } from '../../../../core/site/types';
import { h } from '../../../dom/h';
import type { Desk } from '../../desk';
import type { Pointing } from '../choosing';
import { adjusted } from '../edits';
import type { Make, Pull } from '../pull';

export interface Row {
  el: HTMLElement;
  /** Show it as it is now, beside all else that is set; what is being typed stays. */
  update(v: Setting, all: Settings): void;
}

/** One setting of one thing, and the ways to change it. */
export interface Subject {
  desk: Desk & Pointing;
  id: string;
  /** One step to undo. */
  set(v: Setting): void;
  /** The same while a pointer holds it, or while the keys step it. */
  pulled(v: Setting): void;
  /** Both for a change that is more than a setting. */
  sets(make: Make): void;
  pulls(make: Make): void;
  hold: Pull['hold'];
}

export function subject(desk: Desk & Pointing, pull: Pull, id: string, key: string): Subject {
  const { site } = desk;
  return {
    desk, id, hold: pull.hold,
    set(v) {
      const { layout } = site.plant, next = adjusted(layout, id, { [key]: v }, site.standing(id)?.at), isDrawn = () => !!site.plant.layout.items.get(id)?.it.path.length, was = isDrawn();
      if (next !== layout.site) site.change(next);
      if (!was && isDrawn()) desk.see(id);
    },
    pulled: (v) => pull.to((from) => adjusted(from, id, { [key]: v })),
    sets(make) {
      const { layout } = site.plant, next = make(layout);
      if (next !== layout.site) site.change(next);
    },
    pulls: pull.to,
  };
}

export const rowOf = ({ label, hint }: Pick<Field, 'label' | 'hint'>, ...controls: HTMLElement[]): HTMLElement =>
  h('div.site-row', {}, h('span', { title: hint }, label), ...controls);
