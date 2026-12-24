/** Arms from the side, reaching right, in the arm's own colour. */
import { INK, LIGHT, METAL, box, group, joint, line } from './shapes';

export type ArmShape = 'jointed' | 'scara';

/** A link: its dark edge, then its paint. */
const link = (d: string, paint: string, width: number) => group(line(d, width), line(d, width - 4, paint));

const jointed = (paint: string) => group(
  box(26, 98, 42, 10, INK, 3), link('M47 98V84', paint, 18), link('M47 82L34 40', paint, 14), link('M34 40L88 24', paint, 12), link('M88 24L98 42', paint, 9),
  box(90, 42, 18, 5, METAL), joint(47, 82, 8), joint(34, 40, 7), joint(88, 24, 5.5));

const scara = (paint: string) => group(
  box(18, 98, 40, 10, INK, 3), link('M38 98V46', paint, 24), link('M38 42H74', paint, 18), link('M72 52H98', paint, 18),
  line('M98 34V84', 6), line('M98 36V82', 3, LIGHT), box(90, 83, 16, 5, METAL), joint(38, 42, 6), joint(74, 47, 6));

export const ARM_SHAPES: Record<ArmShape, (paint: string) => SVGElement> = { jointed, scara };
