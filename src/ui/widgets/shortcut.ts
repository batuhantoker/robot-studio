/** How a shortcut reads on this computer. */
const onMac = (): boolean => /Mac|iPhone|iPad/.test(globalThis.navigator?.platform ?? '');

/** Written as on a Mac, "⇧⌘Z"; elsewhere "Ctrl+Shift+Z". */
export const shortcut = (keys: string, mac = onMac()): string => (mac ? keys : keys.replace('⇧⌘', 'Ctrl+Shift+').replace('⌘', 'Ctrl+').replace('⇧', 'Shift+'));
