/** A page that draws nothing, for pictures that are drawn when a scene is built. */
export function canvasStub(): void {
  const noop: unknown = new Proxy({}, { get: (_, key) => () => (key === 'measureText' ? { width: 20 } : key === 'createLinearGradient' ? { addColorStop() {} } : undefined), set: () => true });
  (globalThis as { document?: unknown }).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop }) };
}
