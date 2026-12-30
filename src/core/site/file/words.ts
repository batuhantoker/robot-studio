/** How what is wrong with a file is put into words. */

export const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export const quoted = (v: unknown): string => (typeof v === 'string' ? `“${v}”` : JSON.stringify(v));

/** "a, b and c". */
export const listed = (all: readonly string[], last = 'and'): string => (all.length > 1 ? `${all.slice(0, -1).join(', ')} ${last} ${all.at(-1)}` : all.join());
