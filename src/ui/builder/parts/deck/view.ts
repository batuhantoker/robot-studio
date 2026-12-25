/** Where the arm stands on the deck: its foot dragged on a plan of the base, turned in quarters, or typed in degrees. */
import type { ArmPart, BasePart } from '../../../../core/build/parts/types';
import { dragged, nextQuarter, onDeck, placeText } from '../../../../core/build/place';
import type { Place } from '../../../../core/build/recipe';
import { h, replace } from '../../../dom/h';
import { icon } from '../../../widgets/icons';
import { TURN } from '../icons';
import { type Outline, type Plan, deckPlan, footMark } from './plan';

const WIDTH = 268, HEIGHT = 144;
const USUAL: Place = { x: 0, y: 0, yaw: 0 };
/** Metres an arrow key moves it. */
const NUDGE = 0.01;
const KEYS: Record<string, [number, number]> = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

const degrees = (yaw: number): number => Math.round((yaw * 180) / Math.PI);

export interface DeckView {
  el: HTMLElement;
  update(base: BasePart, arm: ArmPart, outline: Outline, at: Place): void;
}

/** `moving` follows the hand, `place` is where it lets go. */
export function deckView(moving: (at: Place) => void, place: (at: Place) => void): DeckView {
  const frame = h('div.built-plan'), where = h('span.cap.mu');
  const turn = h('input', { type: 'number', step: '5', 'aria-label': 'Which way the arm faces, in degrees to the left' });
  const reset = h('button.tb.ghost', { onclick: () => settle(USUAL) }, 'Reset');
  let base: BasePart, arm: ArmPart, plan: Plan, foot: ReturnType<typeof footMark>, at = USUAL, drawn = '', grip: { x: number; y: number } | null = null;

  const show = (next: Place) => {
    at = next;
    foot.move(at);
    where.textContent = placeText(at);
    foot.el.setAttribute('aria-label', `The arm’s foot: ${placeText(at)}. The arrow keys move it.`);
    if (document.activeElement !== turn) turn.value = String(degrees(at.yaw));
    reset.disabled = !at.x && !at.y && !at.yaw;
  };
  const follow = (next: Place) => {
    show(next);
    moving(at);
  };
  const settle = (next: Place) => {
    follow(onDeck(base.deck, arm.foot.radius, next));
    place(at);
  };

  const under = (e: PointerEvent) => {
    const box = plan.el.getBoundingClientRect();
    return plan.place(((e.clientX - box.left) * WIDTH) / box.width, ((e.clientY - box.top) * HEIGHT) / box.height);
  };
  const draw = (outline: Outline) => {
    plan = deckPlan(base.deck, outline, WIDTH, HEIGHT);
    foot = footMark(plan, arm.foot.radius);
    plan.el.append(foot.el);
    replace(frame, plan.el);
    foot.el.addEventListener('pointerdown', (e) => {
      const p = under(e);
      grip = { x: p.x - at.x, y: p.y - at.y };
      foot.el.setPointerCapture(e.pointerId);
      foot.el.classList.add('held');
    });
    foot.el.addEventListener('pointermove', (e) => {
      if (!grip) return;
      const p = under(e);
      follow(dragged(base.deck, arm.foot.radius, { x: p.x - grip.x, y: p.y - grip.y, yaw: at.yaw }));
    });
    const release = () => {
      if (!grip) return;
      grip = null;
      foot.el.classList.remove('held');
      place(at);
    };
    foot.el.addEventListener('pointerup', release);
    foot.el.addEventListener('pointercancel', release);
    foot.el.addEventListener('keydown', (e) => {
      const way = KEYS[e.key];
      if (!way) return;
      e.preventDefault();
      follow(onDeck(base.deck, arm.foot.radius, { ...at, x: at.x + NUDGE * way[0], y: at.y + NUDGE * way[1] }));
    });
    foot.el.addEventListener('keyup', (e) => KEYS[e.key] && place(at));
  };
  turn.addEventListener('change', () => {
    if (turn.value !== '' && Number.isFinite(Number(turn.value))) settle({ ...at, yaw: (Number(turn.value) * Math.PI) / 180 });
    turn.value = String(degrees(at.yaw));
  });
  turn.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === 'Escape') && turn.blur());

  return {
    el: h('div.built-deck', {}, h('header', {}, h('span.cap', {}, 'Arm’s place'), where), frame,
      h('div.row', {}, h('button.tb', { title: 'A quarter turn to the left', onclick: () => settle({ ...at, yaw: nextQuarter(at.yaw) }) }, icon(TURN), 'Turn 90°'), h('label.built-turn', {}, turn, '°'), reset)),
    update(nextBase, nextArm, outline, next) {
      const now = `${nextBase.id} ${nextArm.id}`;
      [base, arm] = [nextBase, nextArm];
      if (now !== drawn) draw(outline);
      drawn = now;
      if (!grip) show(next);
    },
  };
}
