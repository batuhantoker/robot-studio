/** What the control's screen shows: the ways of the tools over the part, just as the machine's program has them. */
import type { Program } from '../../../../core/site/machines/cnc/program';
import type { Vec3 } from '../../../../core/math/linear/vec';

export interface Shown {
  id: string;
  program: Program;
  /** Pixels a millimetre. */
  scale: number;
  /** Where a tool is on the screen, to the right and up from the middle of the field (mm). */
  at(to: Vec3, tool: number): readonly [number, number];
  /** Draws the part, in the same measures. */
  part(c: CanvasRenderingContext2D): void;
}

export const FIELD = { x: 14, y: 36, w: 300, h: 208 };

/** Cuts are bright, other ways thin. */
export function plot(c: CanvasRenderingContext2D, { program: { from, lines }, scale, at, part }: Shown): void {
  c.save();
  c.beginPath();
  c.rect(FIELD.x, FIELD.y, FIELD.w, FIELD.h);
  c.clip();
  c.translate(FIELD.x + FIELD.w / 2, FIELD.y + FIELD.h / 2);
  c.scale(scale, -scale);
  c.fillStyle = '#27475a';
  c.strokeStyle = '#8fa9b8';
  c.lineWidth = 1.2 / scale;
  part(c);
  for (const cuts of [false, true]) {
    [c.strokeStyle, c.lineWidth] = cuts ? ['#7cc8f2', 1.9 / scale] : ['#c8923a', 1 / scale];
    c.beginPath();
    lines.forEach(({ how, to, tool }, i) => {
      if (how === 'change' || (how === 'cut') !== cuts) return;
      c.moveTo(...at(i ? lines[i - 1].to : from, tool));
      c.lineTo(...at(to, tool));
    });
    c.stroke();
  }
  c.restore();
}
