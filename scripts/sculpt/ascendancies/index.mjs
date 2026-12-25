// Every ascendancy figure, by model name. The prefix keeps them apart from monsters such as the champion.
import * as marauder from './marauder.mjs';import * as ranger from './ranger.mjs';import * as duelist from './duelist.mjs';import * as shadow from './shadow.mjs';import * as templar from './templar.mjs';import * as witch from './witch.mjs';
export const ascendancies=Object.fromEntries(Object.entries({...marauder,...ranger,...duelist,...shadow,...templar,...witch}).filter(([n])=>n.startsWith('asc_')));
