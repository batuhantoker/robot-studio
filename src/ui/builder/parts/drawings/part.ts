/** The drawing of a part: its sort of base, arm or tool, in its own paint and about its size. */
import { type PartCard, NO_TOOL } from '../../../../app/library/builder/parts';
import { PAINT } from '../../../../cad/materials/paint/table';
import type { Part } from '../../../../core/build/choices';
import type { EffectorKind } from '../../../../core/robot/schema/types';
import type { Outline } from '../deck/plan';
import { ARM_SHAPES } from './arms';
import { BASE_SHAPES, type BaseShape } from './bases';
import { METAL, drawing } from './shapes';
import { TOOL_SHAPES } from './tools';

/** The first of these tags decides. */
const BASES: [tag: string, shape: BaseShape][] = [
  ['wheel-legged', 'wheeled dog'], ['quadruped', 'dog'], ['platform', 'platform'], ['front-steering', 'chassis'], ['four-wheel-steering', 'trolley'], ['differential-drive', 'puck'], ['ugv', 'rover'], ['4wd', 'rover'],
];

/** Robots whose models bring their own colours have no paint in the table. */
const OWN: Record<string, string> = { 'armor-spot': '#f4b731', ur5e: PAINT['armor-ur5e'].body.color, franka_panda: PAINT['armor-franka'].body.color };

export const paintOf = ({ id, detail }: PartCard): string => OWN[id] ?? (PAINT[id] ?? PAINT[detail])?.body.color ?? METAL;

const BASE_VIEW = '2 20 124 94', ARM_VIEW = '8 14 112 100', TOOL_VIEW = '10 2 108 110';

/** From `least` for a small one to 1 for a large one, by how many times larger it is. */
const grown = (extent: number, small: number, large: number, least: number): number =>
  least + (1 - least) * Math.min(Math.max(Math.log(extent / small) / Math.log(large / small), 0), 1);

export const shapeOf = (card: PartCard): BaseShape => BASES.find(([tag]) => card.tags.includes(tag))?.[1] ?? 'cart';

const toolShape = (card: PartCard): EffectorKind => (card.tags.includes('gripper') ? 'parallel' : card.id === NO_TOOL ? 'flange' : (card.id as EffectorKind));

export const toolArt = (card: PartCard): SVGElement => TOOL_SHAPES[toolShape(card)]();
export const armArt = (card: PartCard): SVGElement => ARM_SHAPES[card.tags.includes('scara') ? 'scara' : 'jointed'](paintOf(card));

/** How a base looks from above. */
export function outlineOf(card: PartCard): Outline {
  const shape = shapeOf(card);
  return shape === 'puck' ? 'round' : shape === 'dog' ? 'feet' : 'wheels';
}

export function partArt(part: Part, card: PartCard): SVGElement {
  if (part === 'tool') return drawing(TOOL_VIEW, 1, 26, toolArt(card));
  if (part === 'arm') return drawing(ARM_VIEW, grown(card.extent, 0.4, 2.5, 0.72), 30, armArt(card));
  return drawing(BASE_VIEW, grown(card.extent, 0.35, 1.2, 0.72), 50, BASE_SHAPES[shapeOf(card)](paintOf(card)));
}
