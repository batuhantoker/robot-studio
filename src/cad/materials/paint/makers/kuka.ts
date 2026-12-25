/** KUKA. */
import type { Coat, PaintScheme } from '../table';

const BLACK: Coat = { color: '#4a4a49', finish: 'anodized' };
const ORANGE: Coat = { color: '#f88540', finish: 'paint' };

export const KUKA: Record<string, PaintScheme> = {
  // Estimate: read off a 2010 range catalogue thumbnail; KUKA's general orange-on-black scheme.
  'armor-kuka-kr16': {
    body: ORANGE,
    parts: [
      { at: 'base', coat: BLACK },
      { name: /^base_link$/, within: { surfaces: [[-0.4, -0.3, -0.01], [0.3, 0.3, 0.048]] }, coat: ORANGE },
      // The three motors behind the elbow.
      { name: /^link_3$/, within: { surfaces: [[-0.36, -0.05, -0.17], [-0.128, 0.05, 0.1]] }, coat: BLACK },
      // J1 and J2: the same housing, and dark beside the column in the thumbnail.
      { name: /^link_1$/, within: { surfaces: [[-0.085, -0.085, -0.275], [0.085, 0.085, -0.028]] }, coat: BLACK },
      { name: /^link_1$/, within: { surfaces: [[0.178, 0.01, -0.082], [0.343, 0.255, 0.082]] }, coat: BLACK },
    ],
  },
  // White is the standard colour per KUKA's press page; the pedestal is the bare cast metal of its data sheet.
  'armor-kuka-kr3': {
    // Upstream's mesh is coarse: at the default angle its facets smooth into dents.
    crease: Math.PI / 12,
    body: { color: '#f3efec', finish: 'paint' },
    parts: [
      { at: 'base', coat: { color: '#8f8d8b', finish: 'aluminium' } },
      { at: 'tip', coat: BLACK },
    ],
  },
  // Read from the photo on its data sheet, part by part as KUKA's own model has it.
  'armor-kuka-kr8-arc': {
    body: ORANGE,
    parts: [
      { at: 'base', coat: BLACK },
      { at: 'tip', coat: BLACK },
      // The hubs in the two holes of the upper arm, with their screws.
      { name: /^link_1$/, within: { surfaces: [[0.076, 0.076, -0.248], [0.234, 0.116, -0.078]] }, coat: ORANGE },
      { name: /^link_3$/, within: { surfaces: [[-0.082, -0.082, -0.044], [0.082, 0.064, -0.012]] }, coat: ORANGE },
      // Motors, hose and brackets; the two collars are fused to the casting.
      { name: /^link_1$/, within: { surfaces: [[-0.175, -0.192, -0.26], [0.236, 0.251, -0.005]] }, coat: BLACK },
      { name: /^link_1$/, within: { surfaces: [[-0.175, -0.062, -0.263], [0.02, 0.098, 0.015]] }, coat: BLACK },
      { name: /^link_1$/, within: { box: [[0.104, -0.0315, -0.239], [0.236, -0.0165, -0.107]] }, coat: BLACK },
      { name: /^link_1$/, within: { box: [[-0.066, -0.066, -0.1015], [0.066, 0.066, -0.087]] }, coat: BLACK },
      { name: /^link_2$/, within: { surfaces: [[-0.026, -0.034, -0.174], [0.636, 0.027, -0.076]] }, coat: BLACK },
      { name: /^link_3$/, within: { surfaces: [[-0.088, -0.23, -0.19], [0.188, 0.064, 0.256]] }, coat: BLACK },
      // The cover on the elbow, which KUKA's model has in orange and the photo in black.
      { name: /^link_3$/, within: { surfaces: [[0.084, -0.0482, 0.0305], [0.1361, 0.0684, 0.1195]] }, coat: BLACK },
      { name: /^link_4$/, within: { surfaces: [[-0.101, -0.107, -0.112], [0.101, 0.109, 0.038]] }, coat: BLACK },
      // KUKA on the forearm; the inside of the A reaches past this box and stays orange.
      { name: /^link_4$/, within: { surfaces: [[-0.004, -0.1125, -0.509], [0.0355, -0.1084, -0.4015]] }, coat: BLACK },
      { name: /^link_5$/, within: { surfaces: [[0.013, -0.053, 0.021], [0.025, 0.053, 0.08]] }, coat: BLACK },
    ],
  },
};
