import type { CardData, HierarchySegment } from '../models/card.js';

/**
 * 親 id → 直接の子カード配列 のマップを作る。
 * parentId が未設定、または存在しない id を指すカードは最上位（キー undefined）として扱う。
 * 子の順序は cards 配列の出現順を保つ。
 */
export function buildChildrenMap(cards: CardData[]): Map<string | undefined, CardData[]> {
    const ids = new Set(cards.map(c => c.id));
    const map = new Map<string | undefined, CardData[]>();
    for (const card of cards) {
        const key = (card.parentId && ids.has(card.parentId)) ? card.parentId : undefined;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(card);
    }
    return map;
}

/** card が子カードを持つか。 */
export function hasChildren(
    card: CardData,
    childrenMap: Map<string | undefined, CardData[]>
): boolean {
    return (childrenMap.get(card.id)?.length ?? 0) > 0;
}

/** card の直接の子カード配列。無ければ空配列。 */
export function getChildren(
    card: CardData,
    childrenMap: Map<string | undefined, CardData[]>
): CardData[] {
    return childrenMap.get(card.id) ?? [];
}

/**
 * card が最上位（ルート）か。
 * parentId が未設定、または cards に存在しない id を指す場合に true。
 */
export function isRootCard(card: CardData, allIds: Set<string>): boolean {
    return !(card.parentId && allIds.has(card.parentId));
}

/** card の所属段ラベル（階層パスの name を階層順に並べた配列）。無ければ空配列。 */
export function getAffiliationLabels(card: CardData): string[] {
    return (card.hierarchy ?? []).map(seg => seg.name);
}

/**
 * card のルート（最上位）の id を返す。parentId を辿り、存在しなくなった時点の id。
 * 循環参照は seen セットで打ち切る。
 */
export function getRootId(card: CardData, cardById: Map<string, CardData>): string {
    let cur = card;
    const seen = new Set<string>();
    while (cur.parentId && cardById.has(cur.parentId) && !seen.has(cur.id)) {
        seen.add(cur.id);
        cur = cardById.get(cur.parentId)!;
    }
    return cur.id;
}

/**
 * 表示すべき所属段ラベルを返す。
 * - 階層グルーピングが無効（isHierarchyMode=false）のとき: 全段の name。
 * - 有効のとき: resolveHierarchyGroupId が採用する段（headingLevel までの heading と
 *   showUnits 時の直後 unit）を除いた残りの段の name。
 */
export function getDisplayedAffiliation(
    hierarchy: HierarchySegment[] | undefined,
    isHierarchyMode: boolean,
    headingLevel: number,
    showUnits: boolean
): string[] {
    if (!hierarchy || hierarchy.length === 0) return [];
    if (!isHierarchyMode) return hierarchy.map(s => s.name);

    // resolveHierarchyGroupId と同じ走査で消費した段のインデックスを記録する。
    // 連続スライスではなくインデックスセットで管理することで、
    // showUnits=false のとき heading 間の unit が誤って除外されるバグを防ぐ。
    const consumedIdx = new Set<number>();
    let headingCount = 0;
    let acceptingUnits = false;
    for (let i = 0; i < hierarchy.length; i++) {
        const seg = hierarchy[i];
        if (seg.type === 'heading') {
            if (headingCount < headingLevel) {
                consumedIdx.add(i);
                headingCount++;
                acceptingUnits = true;
            } else break;
        } else {
            if (showUnits && acceptingUnits) consumedIdx.add(i);
        }
    }
    return hierarchy.filter((_, i) => !consumedIdx.has(i)).map(s => s.name);
}
