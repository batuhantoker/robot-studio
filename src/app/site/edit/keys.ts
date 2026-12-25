/** Keys while a stage is being built. None of them does anything in another mode, or while something is typed. */
import { joined } from '../../../core/site/edit/lines/joined';
import { nudged } from '../../../core/site/edit/moves/drag';
import { mayTurn, turned } from '../../../core/site/edit/moves/turn';
import type { Studio } from '../../studio/studio';
import { viewCentre } from '../place';
import type { Editing } from './editing';

/** An arrow key moves so far, with Shift further (m). */
const NUDGE = 0.1, STRIDE = 1;
/** So long after the last arrow key all of them are one step to undo. */
const QUIET_MS = 600;
const STAYS = 'Joined pieces stay in their line. ⌘A takes all of it.';
/** To the right of the picture and up in it. */
const ARROWS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

/** What the panels do with all that is picked, and the keys do too. */
export interface Acts {
  copy(): void;
  remove(): void;
}

export const typing = (e: Event): boolean => !!(e.target as Element).closest?.('input, textarea, select, [contenteditable]');

export function bindSiteKeys(studio: Studio, editing: Editing, acts: Acts): void {
  const { store, site } = studio;
  let timer = 0;
  /** Keep where the arrow keys have moved things to. */
  const settle = () => {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    site.change(store.state.site);
  };

  const nudge = ([right, up]: [number, number], far: number) => {
    const { yaw } = viewCentre(studio), c = Math.round(Math.cos(yaw)), s = Math.round(Math.sin(yaw)), { layout } = site.plant;
    const next = nudged(layout, store.state.picked, { x: (c * right - s * up) * far, y: (s * right + c * up) * far });
    if (next === layout.site) return editing.say(STAYS);
    site.preview(next);
    clearTimeout(timer);
    timer = window.setTimeout(settle, QUIET_MS);
  };
  const turn = (quarters: number) => {
    const { layout } = site.plant, { picked } = store.state;
    if (!editing.turnInHand(quarters) && mayTurn(layout, picked)) site.change(turned(layout, picked, (quarters * Math.PI) / 2));
  };
  /** The whole line first, then everything. */
  const pickAll = () => {
    const { picked, site: { items }, scene } = store.state, line = [...joined(site.plant.layout, picked)], robots = picked.filter((id) => scene.some((r) => r.key === id));
    if (line.length > picked.length - robots.length) site.pick(...line, ...robots);
    else site.pick(...items.map((i) => i.id), ...scene.map((r) => r.key));
  };

  const commands: Record<string, (e: KeyboardEvent) => void> = {
    z: (e) => (e.shiftKey ? site.redo() : site.undo()),
    y: () => site.redo(),
    d: () => store.state.picked.length && acts.copy(),
    a: pickAll,
  };
  const keys: Record<string, (e: KeyboardEvent) => void> = {
    r: (e) => turn(e.shiftKey ? -1 : 1),
    delete: () => store.state.picked.length && acts.remove(),
    backspace: () => store.state.picked.length && acts.remove(),
    ' ': () => store.set({ surroundings: { ...store.state.surroundings, motion: !store.state.surroundings.motion } }),
    escape: () => (editing.now.doing ? editing.cancel() : editing.answer(null) || site.pick()),
  };

  addEventListener('keydown', (e) => {
    if (!editing.building || typing(e)) return;
    const arrow = ARROWS[e.key], key = e.key.toLowerCase();
    if (arrow && !e.metaKey && !e.ctrlKey && !e.altKey) {
      if (store.state.picked.length && !editing.now.doing) nudge(arrow, e.shiftKey ? STRIDE : NUDGE);
    } else {
      const act = e.metaKey || e.ctrlKey ? commands[key] : e.altKey ? undefined : keys[key];
      // A button that has the focus is pressed by Space.
      if (!act || (key === ' ' && (e.target as Element).closest?.('button, a, [role="button"]'))) return;
      settle();
      act(e);
    }
    e.preventDefault();
  });
  store.on(['mode', 'picked'], settle);
}
