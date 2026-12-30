/** Line icons of the parts builder: 24×24, stroked in currentColor. */
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const SHARE = svg('<path d="M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>');
export const COPY = svg('<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5a2 2 0 0 0-2-1h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 1 2"/>');
export const SAVE = svg('<path d="M12 4v10.5M7.8 10.4l4.2 4.2 4.2-4.2M5 19.5h14"/>');
export const TRASH = svg('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>');
export const CHECK = svg('<path d="M6.5 12.5l3.5 3.5 7.5-8"/>');
export const TURN = svg('<path d="M5 12a7 7 0 1 0 2.3-5.2"/><path d="M4.5 4.5v4h4"/>');
export const ARROW = svg('<path d="M5 12h13M13 7l5 5-5 5"/>');
export const PARTS = svg('<path d="M4 14h13v3.5H4z"/><circle cx="7.5" cy="18.5" r="1.8"/><circle cx="13.5" cy="18.5" r="1.8"/><path d="M8 14v-3l3-5 6 1.5"/><circle cx="18" cy="8" r="1.3"/>');
export const JOB = svg('<path d="M9 5H7a2 2 0 0 0-2 2v11.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2"/><rect x="9" y="3.5" width="6" height="3.5" rx="1"/><path d="M9 13.5l2.2 2.2 4-4.6"/>');
export const LINK_OUT = svg('<path d="M8 16L17 7M10 7h7v7"/>');
