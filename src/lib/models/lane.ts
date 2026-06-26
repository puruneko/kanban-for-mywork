import type { FilterGroup } from './filter.js';
import type { UpdateOperation } from './updateRule.js';

/**
 * レーン定義。
 * filter: このレーンに表示するカードの条件。
 * updateRules: カードがドロップされた時に適用するルール。
 * order: レーンの表示順（小さいほど左）。
 */
export type LaneDefinition = {
    readonly id: string;
    title: string;
    filter: FilterGroup;
    updateRules: UpdateOperation[];
    order: number;
    /** レーン列を表示するか。false のときは列を非表示にする。既定値: true。 */
    visible?: boolean;
};
