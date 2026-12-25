/** Puts together a robot whose description only defines macros: a file that includes them and calls them. */
import fs from 'node:fs';
import path from 'node:path';

// It lies beside those macros, inside the checkout, where the license above them is found for it too.
export function callerOf({ slug, call, xacro, include = [] }, checkout) {
  const file = path.join(checkout, path.dirname(xacro), `${slug}.call.xacro`);
  const includes = [...include, xacro].map((f) => `<xacro:include filename="${path.join(checkout, f)}"/>`).join('');
  fs.writeFileSync(file, `<robot name="${slug}" xmlns:xacro="http://ros.org/wiki/xacro">${includes}${call}</robot>\n`);
  return file;
}
