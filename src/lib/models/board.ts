import type { LaneDefinition } from './lane.js';
import type { FilterGroup } from './filter.js';
import type { GroupDefinition } from './group.js';

/** kanbanボード全体の設定 */
export type KanbanBoardConfig = {
    lanes: LaneDefinition[];
    globalFilter?: FilterGroup;
    /** グルーピングに使うカードフィールド名。未設定時はグループなしのフラット表示。 */
    groupBy?: string;
    /** グループ定義（表示ラベル・順序）。未定義のグループ値は自動でグループ化される。 */
    groups?: GroupDefinition[];
    /** グループをまたいだカード移動を許可するか。既定値: false（移動不可）。 */
    allowCrossGroupMove?: boolean;
    /** カードタイトルを複数行表示するか。既定値: false（1行、はみ出しは省略記号）。 */
    cardTitleMultiline?: boolean;
    /**
     * グループモード時の横スクロール方式。
     * 'unified': 全グループを1つのスクロール領域として横スクロール（既定）。
     * 'individual': グループごとに独立した横スクロール。
     */
    scrollMode?: 'unified' | 'individual';
    /**
     * グループモード時のレーン高さ表示方式。
     * 'fit': グループ内の全レーンを最大高さに揃えて展開（既定）。
     * 'group-scroll': 各レーンを固定高さに収め、グループ単位で縦スクロール。
     */
    laneLayout?: 'fit' | 'group-scroll';
    /** カラーテーマ。'dark'（既定）または 'light'。 */
    theme?: 'light' | 'dark';
    /**
     * カードの `description` フィールドをツールチップ表示するまでのホバー遅延（ms）。
     * 既定値: 400。
     */
    tooltipDelay?: number;
    /** 階層グルーピング時、グループ化に使う heading の最大レベル。最小 1、既定 2。 */
    headingLevel?: number;
    /** 階層グルーピング時、heading 直下でユニット段でも区切るか。既定 false。 */
    showUnits?: boolean;
    /** カードグループ表示（サブカードのインライン展開）を有効にするか。既定 false。 */
    cardGroupDisplay?: boolean;
    /**
     * カードで表示する任意フィールドのキー一覧。
     * 階層パスとタイトルは常に表示するためここに含めない。既定 []（全て非表示）。
     */
    visibleCardFields?: string[];
};
