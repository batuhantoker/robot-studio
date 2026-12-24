// Reads and edits a hand's MJCF or URDF as text.

// Exactly one match, so an upstream change fails the fetch instead of silently building something else.
export function once(text, pattern, replacement, what) {
  const hits = text.match(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))?.length ?? 0;
  if (hits !== 1) throw new Error(`prosthesis source: expected one ${what}, found ${hits}`);
  return text.replace(pattern, replacement);
}

export const attr = (tag, key) => tag.match(new RegExp(`\\b${key}="([^"]*)"`))?.[1];
// Model joints in document order; equality <joint> elements (joint1/joint2) are not joints.
export const modelJoints = (xml) =>
  [...xml.matchAll(/<joint\b[^>]*>/g)]
    .filter(([tag]) => !/\bjoint1=/.test(tag))
    .map(([tag]) => ({ name: attr(tag, 'name'), range: attr(tag, 'range')?.trim().split(/\s+/).map(Number) }))
    .filter((j) => j.name);
