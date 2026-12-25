/** The lathe's part on its screen, from the side on its centre line, the chuck at the left. */
import type { Program } from '../../../../core/site/machines/cnc/program';
import { SHAFT, TOOLS } from '../../../../core/site/machines/lathe/turning';
import type { Shown } from '../cnc/plot';

/** At the middle of the field: a height over the bar's underside (m). */
const MIDDLE = 0.069;
const across = (z: number) => (z - MIDDLE) * 1000;

export const onScreen = (program: Program): Shown => ({
  id: 'lathe', program, scale: 3.4,
  at: ([off, , high], tool) => [across(high - TOOLS[tool].ahead), (off - TOOLS[tool].out) * 1000],
  part(c) {
    const { contour, raw, foot, high } = SHAFT;
    c.beginPath();
    for (const side of [1, -1]) for (const [z, r] of side > 0 ? contour : [...contour].reverse()) c.lineTo(across(z), side * r * 1000);
    c.closePath();
    c.fill();
    c.stroke();
    for (const side of [1, -1]) c.strokeRect(across(foot), side * raw * 1000, across(high) - across(foot), 0);
    c.setLineDash([6, 1.5, 1.2, 1.5]);
    c.strokeRect(across(foot) - 12, 0, 80, 0);
    c.setLineDash([]);
  },
});
