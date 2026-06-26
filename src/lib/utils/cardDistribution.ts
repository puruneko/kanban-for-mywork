import type { CardData } from '../models/card.js';
import type { LaneDefinition } from '../models/lane.js';
import type { FilterGroup } from '../models/filter.js';
import type { GroupDefinition } from '../models/group.js';
import { evaluateFilter } from './filterEvaluator.js';

export const UNGROUPED_ID = '__ungrouped__';

/** グループの階層ツリーノード。groups パラメータから自動構築される。 */
export type GroupTreeNode = {
    /** グループ ID。groupCardMap に存在しない場合もある（仮想親ノード）。 */
    readonly id: string;
    /** このノード自身に直接カードが存在するか（groupCardMap に id が含まれるか）。 */
    readonly hasCards: boolean;
    readonly children: GroupTreeNode[];
};

/**
 * カードのフィールド値からグループ ID を解決する。
 * 値が配列の場合は先頭から depth 要素を ' / ' で結合してグループ ID とする。
 * 値が未設定の場合は UNGROUPED_ID を返す。
 */
export function resolveGroupId(val: unknown, depth: number): string {
    if (Array.isArray(val)) {
        const parts = val.slice(0, depth).map(String).filter(s => s.length > 0);
        return parts.length > 0 ? parts.join(' / ') : UNGROUPED_ID;
    }
    return (val !== undefined && val !== null) ? String(val) : UNGROUPED_ID;
}

/**
 * カードをレーンに配分する。
 * - globalFilterがあれば先に適用
 * - lanes をorder昇順でソート
 * - 各カードを最初に一致したレーンに配置（一致しないカードは除外）
 * 戻り値: Map<laneId, CardData[]>
 */
export function distributeCards(
    cards: CardData[],
    lanes: LaneDefinition[],
    globalFilter?: FilterGroup
): Map<string, CardData[]> {
    const result = new Map<string, CardData[]>();
    const sortedLanes = [...lanes].sort((a, b) => a.order - b.order);

    for (const lane of sortedLanes) {
        result.set(lane.id, []);
    }

    const filteredCards = globalFilter
        ? cards.filter(card => evaluateFilter(card, globalFilter))
        : cards;

    for (const card of filteredCards) {
        for (const lane of sortedLanes) {
            if (evaluateFilter(card, lane.filter)) {
                result.get(lane.id)!.push(card);
                break;
            }
        }
    }

    return result;
}

/**
 * カードをグループ→レーンの2階層で配分する。
 * - globalFilterを先に適用
 * - groupByField の値でカードをグループ化
 * - 各グループ内で distributeCards と同じロジックでレーンへ配分
 * 戻り値: Map<groupId, Map<laneId, CardData[]>>
 * groupBy フィールドが未設定のカードは UNGROUPED_ID グループに入る
 */
export function distributeCardsByGroup(
    cards: CardData[],
    lanes: LaneDefinition[],
    groupByField: string,
    groups?: GroupDefinition[],
    globalFilter?: FilterGroup,
    sectionDepth: number = 1
): Map<string, Map<string, CardData[]>> {
    const result = new Map<string, Map<string, CardData[]>>();
    const sortedLanes = [...lanes].sort((a, b) => a.order - b.order);

    const filteredCards = globalFilter
        ? cards.filter(card => evaluateFilter(card, globalFilter))
        : cards;

    // グループIDをカードから自動検出する。
    // groups はラベル・表示順の参照にのみ使い、グループ自体は作らない。
    // （グループはカードが実際に属する場合のみ表示する）
    const groupIds = new Set<string>();
    for (const card of filteredCards) {
        groupIds.add(resolveGroupId(card[groupByField], sectionDepth));
    }

    // グループの表示順でソート（定義済みグループ → 未定義グループ → UNGROUPED_ID の順）
    const sortedGroupIds = [...groupIds].sort((a, b) => {
        const aOrder = groups?.find(g => g.id === a)?.order ?? (a === UNGROUPED_ID ? Infinity : 999);
        const bOrder = groups?.find(g => g.id === b)?.order ?? (b === UNGROUPED_ID ? Infinity : 999);
        return aOrder - bOrder;
    });

    // 各グループのレーンマップを初期化
    for (const groupId of sortedGroupIds) {
        const laneMap = new Map<string, CardData[]>();
        for (const lane of sortedLanes) {
            laneMap.set(lane.id, []);
        }
        result.set(groupId, laneMap);
    }

    // カードをグループ→レーンに配分
    for (const card of filteredCards) {
        const groupId = resolveGroupId(card[groupByField], sectionDepth);
        const laneMap = result.get(groupId)!;

        for (const lane of sortedLanes) {
            if (evaluateFilter(card, lane.filter)) {
                laneMap.get(lane.id)!.push(card);
                break;
            }
        }
    }

    return result;
}

/**
 * groupCardMap のキー（グループ ID）から階層ツリーを構築する。
 * - グループ ID は ' / ' 区切りで階層を表す（例: '施設・環境管理 / オフィス移転'）
 * - カードがない中間ノード（仮想親）は hasCards=false として生成される
 * - groups の order によって兄弟ノードをソートする。未定義の場合は子孫の最小 order を継承。
 */
export function buildGroupTree(
    groupCardMap: Map<string, unknown>,
    groups?: GroupDefinition[]
): GroupTreeNode[] {
    const allIds = [...groupCardMap.keys()];
    return _buildTreeLevel('', allIds, groups);
}

function _effectiveOrder(id: string, groups?: GroupDefinition[]): number {
    if (id === UNGROUPED_ID) return Infinity;
    return groups?.find(g => g.id === id)?.order ?? 999;
}

function _buildTreeLevel(
    prefix: string,
    allIds: string[],
    groups?: GroupDefinition[]
): GroupTreeNode[] {
    // この prefix の直下の子 ID セットを収集する
    const childIdSet = new Set<string>();
    for (const id of allIds) {
        if (prefix === '') {
            childIdSet.add(id.split(' / ')[0]);
        } else if (id.startsWith(prefix + ' / ')) {
            const remainder = id.slice(prefix.length + 3);
            childIdSet.add(prefix + ' / ' + remainder.split(' / ')[0]);
        }
    }

    const nodes: GroupTreeNode[] = [];
    for (const childId of childIdSet) {
        const hasCards = allIds.includes(childId);
        const children = _buildTreeLevel(childId, allIds, groups);
        nodes.push({ id: childId, hasCards, children });
    }

    // 兄弟ノードを order でソートする。
    // 自身に GroupDefinition がない場合は子孫の最小 order を継承することで
    // 仮想親ノードも自然な位置に並ぶ。
    function minOrder(node: GroupTreeNode): number {
        const own = _effectiveOrder(node.id, groups);
        if (own !== 999) return own;
        if (node.children.length === 0) return 999;
        return Math.min(...node.children.map(minOrder));
    }

    nodes.sort((a, b) => {
        const ao = minOrder(a);
        const bo = minOrder(b);
        if (ao !== bo) return ao - bo;
        return a.id.localeCompare(b.id, 'ja');
    });

    return nodes;
}
