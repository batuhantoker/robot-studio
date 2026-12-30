/** Kinds and settings that a link names by their place in this list. Links that are out there count on it: add at the end, change nothing else. */
export const SHORT: readonly string[] = [
  'belt length height operator infeed outfeed curve speed width look',
  'rollers slope merge split mill lathe press sealer inspection carrier passer bench rack shelf pallet trolley cabinet',
  'hall gate column lane area fence curtain bollard rail sign',
  'depth hold what every angle side radius rise sends cycle auto size from at to pace walks stops',
  'bays levels layers filled stocked type opens open stands walls floor door style color rails on wide low hatched guard',
  'gap load boxes cartons totes trays panel lamp vice stand high swap',
  'holder part lean',
  'tool',
  'truck dock',
  'stays',
  'station linestart lineend tunnel booth hangers apart wait colour first brings time',
  'parcels sorter exits ways',
  'gluer',
  'product',
].flatMap((line) => line.split(' '));

/** A name the list doesn't have yet goes by itself. */
export const shortName = (name: string): string | number => (SHORT.includes(name) ? SHORT.indexOf(name) : name);

export const fullName = (short: unknown): string => String(typeof short === 'number' ? SHORT[short] : short);
