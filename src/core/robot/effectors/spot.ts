/** How long a gun is at each spot it welds: until its electrodes are shut on the sheets, for as long as the current flows, and until they are open again (s). A maker of guns gives 0.2 to 0.4 s for the current. */
export const SPOT = { shuts: 0.18, flows: 0.3, opens: 0.14 } as const;
