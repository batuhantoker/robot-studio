/** Tools pointing down from the end of an arm. */
import type { EffectorKind } from '../../../../core/robot/schema/types';
import { BLUE, DARK, GROUND, INK, LIGHT, METAL, box, group, line, shape } from './shapes';

const flange = () => group(box(52, 8, 24, 18, METAL), box(42, 24, 44, 9, INK, 3));

const parallel = () => group(flange(), box(36, 33, 56, 24, DARK, 5), box(46, 41, 36, 5, BLUE), box(30, 57, 68, 8, INK, 3),
  shape('M34 65H50V96L44 104H38Z', METAL, INK, 2.5), shape('M94 65H78V96L84 104H90Z', METAL, INK, 2.5), box(49, 82, 5, 20, INK, 1), box(74, 82, 5, 20, INK, 1));

const threeFinger = () => group(flange(), box(38, 33, 52, 22, DARK, 8), box(48, 40, 32, 5, BLUE),
  line('M64 55V98', 11), line('M64 56V97', 6, METAL), line('M44 53L28 74 46 102', 11), line('M44 53L28 74 46 101', 6, METAL),
  line('M84 53L100 74 82 102', 11), line('M84 53L100 74 82 101', 6, METAL));

const suction = () => group(flange(), box(54, 33, 20, 24, METAL), box(50, 44, 28, 8, DARK, 3), line('M78 48H98V30', 4, BLUE),
  shape('M52 57H76L82 76H46Z', DARK), shape(`M46 76H82L98 ${GROUND - 4}H30Z`, BLUE, INK, 2.5));

const torch = () => group(flange(), box(48, 33, 32, 26, DARK, 5), line('M64 59V72Q64 82 74 88L82 93', 13), line('M64 60V72Q64 82 74 88L81 92', 8, METAL),
  shape('M78 86L96 98 90 106 73 96Z', '#c27a45', INK, 2), line('M94 103L101 108', 3));

const spindle = () => group(flange(), box(40, 33, 48, 40, DARK, 6), box(40, 44, 48, 6, BLUE), shape('M48 73H80L74 85H54Z', METAL, INK, 2),
  box(59, 85, 10, 20, LIGHT, 1), line('M59 91L69 87M59 98L69 94M60 104L69 101', 2));

const none = () => group(box(48, 8, 32, 40, METAL, 3), box(34, 46, 60, 12, INK, 4), line('M44 66V72M64 66V72M84 66V72', 5, LIGHT));

export const TOOL_SHAPES: Record<EffectorKind, () => SVGElement> = { parallel, three_finger: threeFinger, suction, torch, spindle, flange: none };
