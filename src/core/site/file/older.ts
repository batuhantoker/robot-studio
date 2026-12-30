/** Names that have changed, for stages that were kept or written down before. */
const KINDS: Readonly<Record<string, string>> = { carline: 'station', carsin: 'linestart', carsout: 'lineend', cartunnel: 'tunnel' };

/** Nothing that a stage is kept as lies deeper. */
const DEEP = 6;

/** A kind, or a thing by its kind and number. */
const called = (name: string): string => name.replace(/^car(?:line|sin|sout|tunnel)(?=-\d+$|$)/, (was) => KINDS[was]);
const isOld = (name: unknown): boolean => typeof name === 'string' && called(name) !== name;

/** What was kept, whatever it is, with the names that things have now; what somebody called them stays. `was` is for what belongs to a thing with an old name. */
export function inNewNames(raw: unknown, was = false, deep = DEEP): unknown {
  if (typeof raw === 'string') return called(raw);
  if (!raw || typeof raw !== 'object' || !deep) return raw;
  if (Array.isArray(raw)) return raw.map((v) => inNewNames(v, was, deep - 1));
  const its = was || ('kind' in raw && isOld(raw.kind));
  return Object.fromEntries(Object.entries(raw).map(([k, v]) => [its && k === 'car' ? 'first' : called(k), k === 'name' ? v : inNewNames(v, its || isOld(k), deep - 1)]));
}
