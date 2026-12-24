/** The license of an ARMOR robot: read from every upstream file it is made of, with its texts put beside the build. */
import fs from 'node:fs';
import path from 'node:path';
import { findLicense } from '../../licenses/find.mjs';
import { writeLicense } from '../../licenses/write.mjs';
import { ARMOR_CACHE, ARMOR_OUT, ROBOTS_DIR } from '../../paths.mjs';
import { licenseEntry } from '../entry.mjs';
import { loadUrdf } from '../prepare/urdf-rewrite.mjs';
import { resolveMesh } from '../resolve/mesh-path.mjs';
import { resolveSource } from '../resolve/source.mjs';

export function readLicense(robot, src, meshes, out) {
  if (robot.spdx) return { spdx: robot.spdx, file: null };
  const { spdx, texts, note } = findLicense([...src.sources, ...meshes], src.places);
  return { spdx, file: writeLicense(texts, out), note };
}

// A finished build whose license is read again, its meshes and model left as they are.
export async function withFreshLicense(robot, entry, repoDirs) {
  if (robot.spdx) return { ...entry, license: licenseEntry(robot, { spdx: robot.spdx, file: null }) };
  const src = await resolveSource(robot, path.join(ARMOR_CACHE, 'work', robot.slug), repoDirs);
  const { meshRefs } = loadUrdf(fs.readFileSync(src.urdf, 'utf8'), path.basename(src.urdf));
  const meshes = new Set(meshRefs.map((r) => resolveMesh(r.ref, src.ctx)).filter(Boolean));
  const license = licenseEntry(robot, readLicense(robot, src, meshes, path.join(ARMOR_OUT, robot.slug)));
  const before = entry.license.file;
  if (before && before !== license.file) fs.rmSync(path.join(ROBOTS_DIR, before), { force: true });
  return { ...entry, license };
}
