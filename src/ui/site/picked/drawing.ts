/** The drawings this part of the panel shows. */
import { MODE_ICON } from '../../shell/icons';
import { drawn } from '../icons';
import { SIGN } from '../icons/signs';

export { itemArt } from '../icons';
export const robotArt = (): Element => drawn(MODE_ICON.pose);
export const AIM = SIGN.aim;
