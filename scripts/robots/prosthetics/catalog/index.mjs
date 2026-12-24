// Prosthetic hands, each fetched from its maker's repository at a pinned commit and mounted at the wrist.
// `prosthesis.motors` is what the wearer commands: each motor drives its joints as offset + scale · motor.
import { abilityHand } from './ability.mjs';
import { allegroHand, leapHand, shadowHand, sharpaWave } from './menagerie.mjs';
import { softHand, softHand2 } from './softhand.mjs';

export const PROSTHESES = [
  abilityHand('right'), abilityHand('left'), softHand('right'), softHand('left'), softHand2('right'), softHand2('left'),
  shadowHand('right'), shadowHand('left'), leapHand(), allegroHand(), sharpaWave(),
];
export const PROSTHESIS_IDS = PROSTHESES.map((p) => p.id);
