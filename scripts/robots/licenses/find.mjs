/** What holds for the upstream files of a robot: for each file the nearest statement, and all of them together. */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectSpdx, isKnown } from './detect.mjs';
import { reuseIds } from './reuse.mjs';
import { declaredAbove, isNamed, sameFamily, spdxOf } from './ros-package.mjs';
import { headerNotice, licenseFiles, noticeFiles, readText, shelvedTexts } from './stated.mjs';

// Apache-2.0 asks for a copy of itself, and is the same for everyone; a BSD or MIT text needs its maker's name.
const STANDARD = { 'Apache-2.0': path.join(path.dirname(fileURLToPath(import.meta.url)), 'texts', 'Apache-2.0.txt') };

// `roots` are checkouts, `{ dir, key }` with the robot's own first, and an unpacked `{ dir, zip }`, which lies where its zip does.
const rootOf = (file, roots) => roots.find((r) => file.startsWith(r.dir + path.sep));

function foldersAbove(file, roots) {
  const root = rootOf(file, roots);
  const dirs = [];
  for (let dir = path.dirname(file); dir !== root.dir; dir = path.dirname(dir)) dirs.push(dir);
  return [...dirs, root.dir, ...(root.zip ? foldersAbove(root.zip, roots) : [])];
}

function labelOf(file, roots) {
  const root = rootOf(file, roots);
  if (!root) return path.basename(file);
  const inside = path.relative(root.dir, file).split(path.sep).join('/');
  return root === roots[0] ? inside : `${root.key ?? path.basename(root.zip)}/${inside}`;
}

// Upstream's text of a license that it only names: in LICENSES/, else the nearest license file that reads as it.
function textOf(id, dirs) {
  const reads = (file) => path.basename(file).startsWith(`${id}.`) || detectSpdx(readText(file)) === id;
  return shelvedTexts(dirs.at(-1)).find(reads) ?? dirs.flatMap(licenseFiles).find(reads) ?? null;
}

// The file's own word, then the nearest text in a folder above it, then the package.xml above it.
function statedFor(file, dirs, header) {
  const own = reuseIds(file, dirs, header) ?? [detectSpdx(header ?? '')].filter(Boolean);
  if (own.length) return own.map((name) => ({ spdx: isKnown(name) ? name : null, text: textOf(name, dirs), name, by: file }));
  for (const dir of dirs) {
    const texts = licenseFiles(dir);
    if (texts.length) return texts.map((text) => ({ spdx: detectSpdx(readText(text)), text }));
  }
  const names = declaredAbove(dirs)?.names ?? [];
  if (!names.length) return [{ spdx: null, text: null }];
  return names.map((name) => ({ spdx: spdxOf(name), text: spdxOf(name) && textOf(spdxOf(name), dirs), name, by: 'package.xml' }));
}

const LOCAL = 'local use only, do not redistribute';

function noteOn(part, roots, alone) {
  if (part.spdx && part.text) return null;
  if (part.text) return `unrecognised license text in ${labelOf(part.text, roots)}; read it before reuse`;
  if (!part.name) return `no license found upstream${alone ? '' : ` for ${labelOf(part.of, roots)}`} — ${LOCAL}`;
  const said = `no LICENSE file; ${part.by === 'package.xml' ? part.by : labelOf(part.by, roots)} declares "${part.name}"`;
  if (!part.spdx) return `${said} (variant unknown) — ${LOCAL}`;
  if (STANDARD[part.spdx]) return `${said}, whose standard text is added here`;
  return part.by === 'package.xml' ? `${said}, but neither the license text nor its copyright line is there` : said;
}

const plain = (text) => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Who a notice names, from its year on, however the line around it is written.
const holdersIn = (notice) => notice.split('\n').filter((line) => /copyright|©/i.test(line))
  .map((line) => plain(line.replace(/https?:\S+|all rights reserved/gi, '').replace(/^\D*(?=\d{4})/, '')));

/** `spdx` when all of `files` may be published, the texts that must go along with them, and a note on what is unclear. */
export function findLicense(files, roots) {
  const parts = new Map(), against = new Map(), headers = new Map(), notices = new Set();
  for (const file of files) {
    const dirs = foldersAbove(file, roots), header = headerNotice(file), stated = statedFor(file, dirs, header);
    for (const part of stated) {
      const key = part.text ?? part.spdx ?? part.name;
      if (!parts.has(key)) parts.set(key, { ...part, of: file });
    }
    const declared = declaredAbove(dirs), names = declared?.names.filter(isNamed) ?? [];
    if (names.length && stated.every((p) => p.spdx && !names.some((name) => sameFamily(name, p.spdx)))) against.set(labelOf(declared.file, roots), names);
    if (header && !headers.has(header)) headers.set(header, file);
    dirs.flatMap(noticeFiles).forEach((notice) => notices.add(notice));
  }
  const all = [...parts.values()], ids = [...new Set(all.map((p) => p.spdx))];
  const texts = [], known = new Set();
  const add = (label, text, spdx, file) => {
    if (!known.has(plain(text))) texts.push({ label, text, spdx, file });
    known.add(plain(text));
  };
  const addFile = (file, spdx) => add(labelOf(file, roots), readText(file), spdx, file);
  for (const p of all) if (p.text ?? STANDARD[p.spdx]) addFile(p.text ?? STANDARD[p.spdx], p.spdx);
  // A LICENSE that only sums its license up has the whole text in LICENSES/.
  for (const file of roots.flatMap((r) => shelvedTexts(r.dir))) if (ids.includes(detectSpdx(readText(file)))) addFile(file, detectSpdx(readText(file)));
  if (texts.length) notices.forEach((file) => addFile(file));
  for (const [header, file] of texts.length ? headers : []) {
    if (holdersIn(header).some((who) => ![...known].some((text) => text.includes(who)))) add(labelOf(file, roots), header);
  }
  const notes = [...all.map((p) => noteOn(p, roots, all.length === 1)), ...[...against].map(([label, names]) => `${label} declares "${names.join('", "')}"`)];
  return { spdx: ids.includes(null) ? null : ids.join(' AND '), texts, note: notes.filter(Boolean).join('; ') || undefined };
}
