import type { CardData } from './card.js';
import type { RuleWarning } from './updateRule.js';
import type { KanbanBoardConfig } from './board.js';
import type { FilterGroup } from './filter.js';

/** カードがレーン間を移動した時のイベント */
export type CardMoveEvent = {
    card: CardData;
    updatedCard: CardData;
    sourceLaneId: string;
    targetLaneId: string;
    warnings: RuleWarning[];
};

/** ボード設定が変更された時のイベント */
export type ConfigChangeEvent = {
    config: KanbanBoardConfig;
};

/** グローバルフィルタが変更された時のイベント */
export type FilterChangeEvent = {
    filter: FilterGroup | undefined;
};
