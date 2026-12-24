/** Which grips each hand can really make: the object, where it sits, how each digit gets there. Values come from searches against the hand's own meshes. */
import type { Tuck } from '../gesture';
import { mirrored } from '../grasp/mirror';
import type { Grasp } from '../grasp/types';
import { ABILITY } from './ability';
import { ALLEGRO } from './allegro';
import { LEAP } from './leap';
import { SHADOW } from './shadow';
import { SHARPA } from './sharpa';
import { PISA, QB, QB_LEFT_POWER } from './softhand';

const left = (n: string) => n.replace(/^rh_/, 'lh_');

/** Over the index and middle in the fist; for one to four, folded as far across the palm as its joints go. */
const SHADOW_TUCK: Tuck = {
  over: { rh_THJ5: 0.33, rh_THJ4: 1.22, rh_THJ3: 0.02, rh_THJ2: 0.07, rh_THJ1: 1.05 },
  across: { rh_THJ5: 0.2, rh_THJ4: 1.22, rh_THJ3: 0.21, rh_THJ2: 0.1, rh_THJ1: 1.25 },
};
const renamed = (t: Record<string, number>) => Object.fromEntries(Object.entries(t).map(([n, v]) => [left(n), v]));

/** Where the thumb goes while each hand counts. */
export const COUNT_TUCK: Record<string, Tuck> = {
  shadow_hand_right: SHADOW_TUCK,
  shadow_hand_left: { over: renamed(SHADOW_TUCK.over!), across: renamed(SHADOW_TUCK.across!) },
  allegro_hand_right: { over: { thj0: 1.4, thj1: 1.16, thj2: 0.42, thj3: 1.09 } },
  leap_hand_right: { over: { th_cmc: 0.47, th_axl: 0.47, th_mcp: 0.5, th_ipl: 1.88 } },
  // A fist a little looser than its pointing grip leaves the thumb room to lie across it; ring and little touch at an equal curl.
  sharpa_wave_right: { curl: 0.75, over: { right_thumb_CMC_FE: 1.92, right_thumb_CMC_AA: 0, right_thumb_MCP_FE: -0.5, right_thumb_MCP_AA: -0.3, right_thumb_IP: 1.2, right_pinky_MCP_FE: 0.49 } },
  psyonic_ability_hand_right: { over: { thumb_rotator: -1, thumb_flexor: 0.8 } },
  psyonic_ability_hand_left: { over: { thumb_rotator: -1, thumb_flexor: 0.8 } },
};

export const GRASPS: Record<string, Grasp[]> = {
  shadow_hand_right: SHADOW,
  shadow_hand_left: SHADOW.map((g) => mirrored(g, left)),
  psyonic_ability_hand_right: ABILITY,
  psyonic_ability_hand_left: ABILITY.map((g) => mirrored(g)),
  pisa_iit_softhand_right: PISA,
  pisa_iit_softhand_left: PISA.map((g) => mirrored(g)),
  qb_softhand2_right: QB,
  qb_softhand2_left: QB.map((g) => mirrored(g)).map((g) => (g.name === 'power' ? { ...g, ...QB_LEFT_POWER } : g)),
  allegro_hand_right: ALLEGRO,
  leap_hand_right: LEAP,
  sharpa_wave_right: SHARPA,
};
