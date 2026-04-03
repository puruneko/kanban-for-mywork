import type { LaneDefinition } from './lane.js';
import type { FilterGroup } from './filter.js';

/** kanbanボード全体の設定 */
export type KanbanBoardConfig = {
    lanes: LaneDefinition[];
    globalFilter?: FilterGroup;
};
