import { runtime, state } from '../../state/store';
import { dropLevel } from './progress';

/** Item level of drops in the current area. Atlas maps start at 68, whatever the character level. */
export const areaItemLevel = () => dropLevel(state, runtime.monsterLevel || 1, runtime.mapTier || 1);
