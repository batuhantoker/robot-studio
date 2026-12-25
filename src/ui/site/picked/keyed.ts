/** What a button does, with the key that does the same: "Another one like it  ( ⌘D )". */
import { shortcut } from '../../widgets/shortcut';

export const keyed = (does: string, key: string): string => `${does}  ( ${shortcut(key)} )`;
