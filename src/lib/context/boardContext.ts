import type { CardData } from '../models/card.js';

export const BOARD_CONTEXT_KEY = Symbol('kanban-board');

export type BoardContext = {
    readonly tooltipDelay: number;
    /** カードグループ表示が有効か。 */
    readonly cardGroupDisplay: boolean;
    /** 展開中カード ID 集合（読み取り用）。 */
    readonly expandedIds: Set<string>;
    /** カードの展開/集約をトグルする。 */
    toggleExpand(cardId: string): void;
    /** 指定カードグループへフォーカス（スクロール）する。 */
    focusCardGroup(cardId: string): void;
    /** カード id から直接の子カード配列を返す。 */
    getChildCards(cardId: string): CardData[];
    /** カード id からカードを返す。 */
    getCard(cardId: string): CardData | undefined;
    /**
     * rootId をルートとする子孫のうち、展開されていて子を持つカードを DFS 順で返す。
     * これらが generated=true のカードグループとしてレーンにフラット生成される。
     */
    getGeneratedGroups(rootId: string): CardData[];
    /** フォーカス強調中のカード id（展開で生成された要素のハイライト）。 */
    readonly focusedCardId: string | undefined;
    /** フォーカス強調するカードを設定する。undefined でクリア。 */
    setFocusedCard(cardId: string | undefined): void;
    /** カードで表示する任意フィールドのキー一覧（順序付き）。 */
    readonly visibleCardFields: string[];
    /** フィールドキー → ラベルのマップ（fieldDefinitions から構築）。 */
    readonly fieldLabels: Map<string, string>;
    /** card の表示用所属段ラベル（現在のグルーピングを考慮）。 */
    affiliationFor(card: CardData): string[];
};
