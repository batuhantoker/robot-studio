/** Menagerie and the hands: what is read for the files we copy must be the license their catalog expects. */
import { findLicense } from './find.mjs';

export function checkLicense(files, roots, robot) {
  const found = findLicense(files, roots);
  if (found.spdx !== robot.spdx) {
    throw new Error(`${robot.dir} reads as ${found.spdx ?? 'unrecognised/restrictive'}, expected ${robot.spdx}${found.note ? ` (${found.note})` : ''}`);
  }
  return found;
}
