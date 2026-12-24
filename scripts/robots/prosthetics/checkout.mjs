// Where the makers' repositories are: each one's checkout in the cache, and its pages on the web.
import path from 'node:path';
import { sparseCheckout } from '../git/sparse.mjs';
import { STUDIO } from '../paths.mjs';
import { PROSTHETICS_HOSTS, PROSTHETICS_REPOS } from './catalog/repos.mjs';

export const PROSTHETICS_CACHE = path.join(STUDIO, '.cache', 'prosthetics');
export const repoDir = (repo) => path.join(PROSTHETICS_CACHE, repo.split('/')[1]);
const host = (repo) => PROSTHETICS_HOSTS[repo] ?? 'https://github.com';
export const browse = (repo, commit, dir) => `${host(repo)}/${repo}/${host(repo).includes('bitbucket') ? 'src' : 'tree'}/${commit}/${dir}`;

export async function ensureProstheticRepos(hands) {
  for (const repo of new Set(hands.map((h) => h.repo))) {
    const dirs = [...new Set(hands.filter((h) => h.repo === repo).map((h) => h.dir))];
    await sparseCheckout({ url: `${host(repo)}/${repo}`, commit: PROSTHETICS_REPOS[repo], dir: repoDir(repo), dirs, label: repo });
  }
}
