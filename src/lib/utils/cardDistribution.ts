import type { CardData } from '../models/card.js';
import type { LaneDefinition } from '../models/lane.js';
import type { FilterGroup } from '../models/filter.js';
import { evaluateFilter } from './filterEvaluator.js';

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
