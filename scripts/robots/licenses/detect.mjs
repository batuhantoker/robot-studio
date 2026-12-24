/**
 * Which license a text is, by SPDX id. Each one listed lets us pass on a converted copy of the model; a text that is
 * none of them, or one that forbids it (NoDerivatives), reads as null and keeps its robot from being published.
 */
const RULES = [
  [null, /NoDerivatives|creativecommons\.org\/licenses\/by(-nc)?-nd\//i],
  ['CC-BY-NC-SA-4.0', /Attribution-NonCommercial-ShareAlike 4\.0|creativecommons\.org\/licenses\/by-nc-sa\/4\.0/i],
  ['CC-BY-NC-4.0', /Attribution-NonCommercial 4\.0|creativecommons\.org\/licenses\/by-nc\/4\.0/i],
  ['CC-BY-SA-4.0', /Attribution-ShareAlike 4\.0|creativecommons\.org\/licenses\/by-sa\/4\.0/i],
  ['CC-BY-4.0', /Attribution 4\.0|creativecommons\.org\/licenses\/by\/4\.0/i],
  ['CC0-1.0', /CC0 1\.0|Creative Commons Zero/i],
  ['AGPL-3.0', /GNU AFFERO GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['LGPL-3.0', /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['LGPL-2.1', /GNU LESSER GENERAL PUBLIC LICENSE\s+Version 2\.1/i],
  ['GPL-3.0', /GNU GENERAL PUBLIC LICENSE\s+Version 3/i],
  ['GPL-2.0', /GNU GENERAL PUBLIC LICENSE\s+Version 2/i],
  ['MulanPSL-2.0', /Mulan Permissive Software License,?\s+Version 2/i],
  ['CERN-OHL-W-2.0', /CERN Open Hardware Licence Version 2 - Weakly Reciprocal/i],
  ['CERN-OHL-S-2.0', /CERN Open Hardware Licence Version 2 - Strongly Reciprocal/i],
  ['CECILL-2.1', /CeCILL[^-]{0,40}2\.1/i],
  ['CECILL-C', /CeCILL-C/i],
  ['CECILL-B', /CeCILL-B/i],
  ['MPL-2.0', /Mozilla Public License,?\s+(Version|v\.?)\s*2\.0/i],
  ['Apache-2.0', /Apache License,?\s+Version 2\.0/i],
  ['BSD-3-Clause-Clear', /The Clear BSD License/i],
  ['MIT', /Permission is hereby granted, free of charge/i],
  ['BSL-1.0', /Boost Software License/i],
  ['Unlicense', /This is free and unencumbered software released into the public domain/i],
];
const BSD = /Redistribution and use in source and binary forms, with or without modification, are permitted/i;
const TAG = /SPDX-License-Identifier:\s*([\w.+-]+)/i;
const KNOWN = new Set(['BSD-2-Clause', 'BSD-3-Clause', ...RULES.map(([id]) => id).filter(Boolean)]);

// A maker's own terms may quote a license far below, for the software they used; that one grants us nothing.
const HEAD_CHARS = 2000;

export const isKnown = (id) => KNOWN.has(id);

// A LICENSE may go on with those of the software it was made with, so the first one it names is the one it grants.
export function detectSpdx(text) {
  const t = text.replace(/\s+/g, ' ');
  const found = RULES.map(([id, rule]) => ({ id, at: t.search(rule) }));
  const bsd = t.search(BSD);
  const third = /Neither the name|names of its contributors/i.test(t.slice(bsd, bsd + 1500));
  found.push({ id: third ? 'BSD-3-Clause' : 'BSD-2-Clause', at: bsd });
  const tag = TAG.exec(t);
  if (tag) found.push({ id: isKnown(tag[1]) ? tag[1] : null, at: tag.index });
  const [first] = found.filter((f) => f.at >= 0).sort((a, b) => a.at - b.at);
  return first?.at < HEAD_CHARS ? first.id : null;
}
