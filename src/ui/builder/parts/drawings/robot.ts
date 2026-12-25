/** A whole robot from the side: its base, arm and tool put together, all at one scale. */
import { NO_TOOL } from '../../../../app/library/builder/parts';
import type { RobotCard } from '../../../../app/library/builder/robots-for';
import { PAINT } from '../../../../cad/materials/paint/table';
import { BASE_SHAPES, type BaseShape } from './bases';
import { armArt, paintOf, shapeOf, toolArt } from './part';
import { BLUE, DARK, GROUND, INK, METAL, box, group, line, svg, wheel } from './shapes';

/** The top of a base in its drawing, where it is not the usual one, and how long a base is there. */
const DECK: Partial<Record<BaseShape, number>> = { trolley: 80, puck: 74, dog: 34, 'wheeled dog': 34 }, USUAL = 62, LONG = 108;
/** In the arm's drawing: the middle of its foot, and of its flange. In the tool's: where that goes. */
const FOOT = [47, 108], FLANGE = { jointed: [99, 46], scara: [98, 87] }, TOOL = [64, 10];
/** How large a tool is beside its arm. */
const TOOL_SIZE = 0.36;
/** Every robot stands on the same line; the view goes from its back to its tool. */
const TOP = -62, HIGH = 176;

const placed = (x: number, y: number, size: number, [cx, cy]: number[], part: SVGElement) =>
  svg('g', { transform: `translate(${x - cx * size} ${y - cy * size}) scale(${size})` }, part);

function built({ base, arm, tool }: NonNullable<RobotCard['parts']>, ahead: number): [SVGElement, right: number] {
  const shape = shapeOf(base), x = 64 + ahead * LONG, y = DECK[shape] ?? USUAL, size = 0.55 + 0.45 * arm.extent;
  const [fx, fy] = FLANGE[arm.tags.includes('scara') ? 'scara' : 'jointed'];
  const flange = x + (fx - FOOT[0]) * size, bare = tool.id === NO_TOOL && !tool.tags.length;
  const end = bare ? [] : [placed(flange, y + (fy - FOOT[1]) * size, TOOL_SIZE * size, TOOL, toolArt(tool))];
  return [group(...end, BASE_SHAPES[shape](paintOf(base)), placed(x, y, size, FOOT, armArt(arm))), flange + (bare ? 12 : 18) * size];
}

/** A lift on a small base, with an arm that slides out of it. */
const lift = (paint: string) => group(
  wheel(58, 11), box(18, 88, 58, 14, INK, 5), box(18, 84, 58, 10, paint, 4), box(30, -44, 13, 130, INK, 3), box(33, -40, 7, 122, METAL, 2), box(26, -52, 24, 11, DARK, 3), box(44, -49, 5, 5, BLUE, 1),
  box(26, 6, 26, 24, DARK, 4), box(50, 11, 34, 14, INK, 2), box(82, 13, 22, 10, METAL, 2), box(102, 9, 12, 18, DARK, 3), line('M114 12L126 9 132 14M114 24L126 27 132 22', 4));

/** Drawn for the robots that come complete; `lift` is the only one so far. */
export function robotArt(card: RobotCard): SVGElement {
  const [robot, right] = card.parts ? built(card.parts, card.ahead) : [lift(PAINT[card.id.replace('cad:', '')]?.body.color ?? METAL), 136];
  return svg('svg', { class: 'robot-art', viewBox: `0 ${TOP} ${Math.max(right, 124) + 2} ${HIGH}`, preserveAspectRatio: 'xMidYMax meet', 'aria-hidden': 'true', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' },
    svg('ellipse', { cx: 64, cy: GROUND - 1, rx: 56, ry: 4, fill: '#1d354d', opacity: 0.12 }), robot);
}
