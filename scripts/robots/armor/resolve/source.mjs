import fs from 'node:fs';
import path from 'node:path';
import { runHelper, unzip } from '../prepare/python.mjs';
import { callerOf } from './caller.mjs';
import { ensureRepo, repoDir } from './checkout.mjs';
import { download } from './download.mjs';
import { listFiles, packageMap } from './packages.mjs';

// Checks out the robot's repo(s) and returns its source URDF on disk plus the lookup context for meshes; `sources` are
// the upstream files that the URDF comes from, `places` where they and the meshes lie (see licenses/find.mjs).
// `repoDirs`: the sparse set for the main repo (the union over all robots sharing it, so it is checked out once).
export async function resolveSource(robot, workDir, repoDirs = robot.dirs) {
  if (robot.url) {
    const urdf = await download(robot.url, robot.sha256, path.join(workDir, 'source.urdf'));
    const ctx = { urdfDir: workDir, files: [urdf], packages: new Map() };
    return { roots: [workDir], repos: [], urdf, sources: [urdf], places: [{ dir: workDir }], ctx };
  }
  const main = await ensureRepo(robot.repo, repoDirs);
  const extras = Object.entries(robot.extra ?? {});
  for (const [key, dirs] of extras) await ensureRepo(key, dirs);
  const roots = [main, ...extras.map(([key]) => repoDir(key))];
  if (robot.zip) {
    const unpacked = path.join(workDir, 'unzipped');
    fs.rmSync(unpacked, { recursive: true, force: true });
    await unzip(path.join(main, robot.zip), unpacked);
    roots.push(unpacked);
  }
  const files = listFiles(roots);
  const packages = packageMap(files, roots);

  let urdf, sources;
  if (robot.urdf) urdf = path.join(main, robot.urdf);
  else if (robot.zip) urdf = path.join(roots.at(-1), robot.inner);
  else if (robot.xacro) {
    urdf = path.join(workDir, 'expanded.urdf');
    const job = {
      input: robot.call ? callerOf(robot, main) : path.join(main, robot.xacro),
      output: urdf,
      args: robot.args ?? {},
      packages: Object.fromEntries(packages),
    };
    sources = JSON.parse((await runHelper('expand_xacro.py', job, workDir)).split('\n').at(-1));
  } else throw new Error('catalog entry needs urdf, xacro or zip');
  if (!fs.existsSync(urdf)) throw new Error(`source URDF not found: ${path.relative(main, urdf)}`);
  // Relative mesh paths in a xacro are relative to the xacro, not to the expanded output.
  const urdfDir = path.dirname(robot.xacro ? path.join(main, robot.xacro) : urdf);
  const repos = [{ key: robot.repo, dir: main }, ...extras.map(([key]) => ({ key, dir: repoDir(key) }))];
  const places = robot.zip ? [...repos, { dir: roots.at(-1), zip: path.join(main, robot.zip) }] : repos;
  return { roots, repos, urdf, sources: sources ?? [urdf], places, ctx: { urdfDir, files, packages } };
}
