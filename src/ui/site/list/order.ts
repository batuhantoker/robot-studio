/** Puts elements into an order and moves only those that aren't where they belong. */
export function arrange(host: HTMLElement, want: readonly Element[]): void {
  const stay = new Set(want);
  for (const c of [...host.children]) if (!stay.has(c)) c.remove();
  want.forEach((c, i) => host.children[i] !== c && host.insertBefore(c, host.children[i] ?? null));
}
