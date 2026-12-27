/** Small signs for the tools of the Stage mode, in the shell's lines. */
import { svg } from '../../widgets/icons';

export const SIGN = {
  undo: svg('<path d="M9 14L4.5 9.5 9 5"/><path d="M5 9.5h8.75a5.25 5.25 0 0 1 0 10.5H10"/>'),
  redo: svg('<path d="M15 14l4.5-4.5L15 5"/><path d="M19 9.5h-8.75a5.25 5.25 0 0 0 0 10.5H14"/>'),
  above: svg('<rect x="4" y="4" width="16" height="16" rx="1.5"/><path d="M4 10.5h6.5V4M20 13.5h-6V20"/>'),
  fit: svg('<path d="M4 9V5.5A1.5 1.5 0 0 1 5.5 4H9M15 4h3.5A1.5 1.5 0 0 1 20 5.5V9M20 15v3.5a1.5 1.5 0 0 1-1.5 1.5H15M9 20H5.5A1.5 1.5 0 0 1 4 18.5V15"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  turn: svg('<path d="M4.5 14.5a7.5 7.5 0 0 1 15 0"/><path d="M1.8 11.8l2.7 2.7 2.7-2.7M16.8 11.8l2.7 2.7 2.7-2.7"/>'),
  aim: svg('<circle cx="12" cy="12" r="6"/><path d="M12 3v5M12 16v5M3 12h5M16 12h5"/>'),
  compare: svg('<path d="M4 6.5h9M4 12h15.5M4 17.5h6"/>'),
  settings: svg('<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.5"/><circle cx="9" cy="16" r="2.5"/>'),
};
