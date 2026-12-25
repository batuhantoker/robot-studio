/** The rows of the question: a purpose with its picture, the way round it, and a robot that does one. */
import type { RobotCard } from '../../../../app/library/builder/robots-for';
import { PURPOSES, type PurposeId } from '../../../../core/purpose/table';
import { h } from '../../../dom/h';
import { icon } from '../../../widgets/icons';
import { purposeArt } from '../drawings/purposes';
import { robotArt } from '../drawings/robot';
import { CHECK, PARTS } from '../icons';

const row = (tile: Node, name: string, says: string, go: (() => void) | null, on = false, id = '') =>
  h('button.built-choice.built-purpose', { onclick: () => go?.(), disabled: !go, dataset: { id }, class: on ? 'on' : '', 'aria-pressed': go && id ? String(on) : null },
    h('span.built-tile', {}, tile), h('span', {}, h('b', {}, name), h('small', {}, says)), icon(CHECK, 'ico built-check'));

export const purposePicture = (id: PurposeId): HTMLElement => icon(purposeArt(id), 'built-picture');

export function purposeRow(id: PurposeId, on: boolean, go: () => void): HTMLButtonElement {
  const { name, says, missing } = PURPOSES[id];
  return row(purposePicture(id), name, missing ?? says, missing ? null : go, on, id);
}

export const partsRow = (go: () => void): HTMLButtonElement => row(icon(PARTS), 'Something else', 'I choose the parts.', go);

export function robotRow(card: RobotCard, on: boolean, go: () => void): HTMLButtonElement {
  return h('button.built-choice.built-robot', { onclick: go, dataset: { id: card.id }, class: on ? 'on' : '', 'aria-pressed': String(on) },
    h('span.built-tile', {}, robotArt(card)),
    h('span', {}, h('b', {}, card.name), h('small', {}, card.detail), h('span.built-robot-says', {}, card.says), h('span.built-robot-figures', {}, ...card.figures.map((f) => h('span', {}, f)))),
    icon(CHECK, 'ico built-check'));
}
