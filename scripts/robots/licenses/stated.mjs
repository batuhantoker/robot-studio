/** What the files of a folder, and the head of a model file, say of their license. */
import fs from 'node:fs';
import path from 'node:path';

const LICENSE_FILE = /^(licen[cs]e|copying)([._-][\w.-]*)?$/i;
const NOTICE_FILE = /^(notice|attribution)([._-][\w.-]*)?$/i;
const XML_FILE = /\.(urdf|xacro|xml|dae)$/i;
const HASH_FILE = /\.(ya?ml|obj)$/i;
const HEAD_BYTES = 8192;
// The fusion2urdf exporter puts its own MIT license into every package it writes; that says nothing of the robot.
const EXPORTERS_OWN = /Copyright \(c\) 2018 Toshinori Kitamura/;

export const readText = (file) => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '');

const filesLike = (dir, name) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .filter((e) => e.isFile() && name.test(e.name)).map((e) => path.join(dir, e.name)).sort();

export const licenseFiles = (dir) => filesLike(dir, LICENSE_FILE).filter((file) => !EXPORTERS_OWN.test(readText(file)));
export const noticeFiles = (dir) => filesLike(dir, NOTICE_FILE);
// REUSE keeps one text per license in LICENSES/ at the top of the repository.
export const shelvedTexts = (top) => filesLike(path.join(top, 'LICENSES'), /\.(txt|md)$/i);

function headOf(file) {
  const fd = fs.openSync(file, 'r');
  try {
    const buffer = Buffer.alloc(HEAD_BYTES);
    return buffer.toString('utf8', 0, fs.readSync(fd, buffer, 0, HEAD_BYTES, 0));
  } finally {
    fs.closeSync(fd);
  }
}

// The copyright notice at the head of a model file or mesh: in a comment, or in Collada's own field for it.
export function headerNotice(file) {
  const isXml = XML_FILE.test(file);
  if (!isXml && !HASH_FILE.test(file)) return null;
  const head = headOf(file);
  const comments = isXml
    ? [...head.matchAll(/<!--([\s\S]*?)-->/g)].map((m) => m[1])
    : [head.split('\n').filter((l) => l.startsWith('#')).map((l) => l.replace(/^#+ ?/, '')).join('\n')];
  const field = isXml && /<copyright>([^<]+)<\/copyright>/i.exec(head)?.[1];
  if (field) comments.push(`Copyright ${field.trim()}`);
  return comments.filter((c) => /copyright|©|SPDX-/i.test(c)).map((c) => c.replace(/^\s*\n|\s+$/g, '')).join('\n\n') || null;
}
