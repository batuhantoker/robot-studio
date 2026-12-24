/** Puts the license texts of a robot beside its files. */
import fs from 'node:fs';
import path from 'node:path';

// One text stays the file it is upstream; several become one LICENSE, the later ones headed with where they come from.
export function writeLicense(texts, dir) {
  if (!texts.length) return null;
  const [first, ...rest] = texts;
  if (!rest.length && first.file) {
    const name = path.basename(first.file);
    fs.copyFileSync(first.file, path.join(dir, name));
    return name;
  }
  const parts = rest.map((t) => `\n\n---- ${t.label}${t.spdx ? ` (${t.spdx})` : ''} ----\n\n${t.text}`);
  fs.writeFileSync(path.join(dir, 'LICENSE'), first.text + parts.join(''));
  return 'LICENSE';
}
