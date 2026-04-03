import { describe, it, expect } from 'vitest';
import { distributeCards } from '../../src/lib/utils/cardDistribution.js';
import type { CardData } from '../../src/lib/models/card.js';
import type { LaneDefinition } from '../../src/lib/models/lane.js';
import type { FilterGroup } from '../../src/lib/models/filter.js';

const cards: CardData[] = [
    { id: 'c1', status: '未完了', priority: '高' },
    { id: 'c2', status: '進行中', priority: '低' },
    { id: 'c3', status: 'レビュー', priority: '高' },
    { id: 'c4', status: '完了', priority: '低' },
    { id: 'c5', status: '未完了', priority: '低' },
];

function makeFilter(key: string, value: string): FilterGroup {
    return { logic: 'and', conditions: [{ key, operator: 'eq', value }] };
}

const lanes: LaneDefinition[] = [
    { id: 'todo', title: '未完了', filter: makeFilter('status', '未完了'), updateRules: [], order: 1 },
    { id: 'wip', title: '進行中', filter: makeFilter('status', '進行中'), updateRules: [], order: 2 },
    { id: 'review', title: 'レビュー', filter: makeFilter('status', 'レビュー'), updateRules: [], order: 3 },
    { id: 'done', title: '完了', filter: makeFilter('status', '完了'), updateRules: [], order: 4 },
];

describe('distributeCards', () => {
    it('全レーンのエントリーが存在する', () => {
        const result = distributeCards(cards, lanes);
        expect(result.has('todo')).toBe(true);
        expect(result.has('wip')).toBe(true);
        expect(result.has('review')).toBe(true);
        expect(result.has('done')).toBe(true);
    });

    it('各カードが正しいレーンに配分される', () => {
        const result = distributeCards(cards, lanes);
        expect(result.get('todo')!.map(c => c.id)).toEqual(['c1', 'c5']);
        expect(result.get('wip')!.map(c => c.id)).toEqual(['c2']);
        expect(result.get('review')!.map(c => c.id)).toEqual(['c3']);
        expect(result.get('done')!.map(c => c.id)).toEqual(['c4']);
    });

    it('どのレーンにも一致しないカードは除外される', () => {
        const extraCard: CardData = { id: 'c6', status: '保留' };
        const result = distributeCards([...cards, extraCard], lanes);
        const allCards = [...result.values()].flat();
        expect(allCards.find(c => c.id === 'c6')).toBeUndefined();
    });

    it('globalFilterで事前フィルタされる', () => {
        const globalFilter: FilterGroup = makeFilter('priority', '高');
        const result = distributeCards(cards, lanes, globalFilter);
        expect(result.get('todo')!.map(c => c.id)).toEqual(['c1']);
        expect(result.get('wip')!).toEqual([]);
        expect(result.get('review')!.map(c => c.id)).toEqual(['c3']);
    });

    it('order順でレーン評価が行われる（最初の一致レーンに配置）', () => {
        // c1はstatus:未完了 → orderの小さいtodoレーンに入る
        // catch-allレーンをorder:0で追加した場合もc1はtodoに入る
        const catchAll: LaneDefinition = {
            id: 'all',
            title: '全て',
            filter: { logic: 'and', conditions: [] }, // 空のAND = 全てに一致
            updateRules: [],
            order: 0, // 最小order
        };

        // 空のANDグループは全てのconditionsがtrue（条件なし）→ every([]) = true
        const result = distributeCards(cards, [catchAll, ...lanes]);
        // order:0のcatch-allが先に評価されるので全カードがcatch-allに入る
        expect(result.get('all')!.length).toBe(cards.length);
        expect(result.get('todo')!).toEqual([]);
    });

    it('空のcardsでも正常動作する', () => {
        const result = distributeCards([], lanes);
        for (const lane of lanes) {
            expect(result.get(lane.id)).toEqual([]);
        }
    });

    it('空のlanesでも正常動作する', () => {
        const result = distributeCards(cards, []);
        expect(result.size).toBe(0);
    });
});
