import { describe, it, expect } from 'vitest';
import { evaluateFilter } from '../../src/lib/utils/filterEvaluator.js';
import type { CardData } from '../../src/lib/models/card.js';
import type { FilterGroup } from '../../src/lib/models/filter.js';

const card: CardData = {
    id: 'c1',
    title: 'APIの実装',
    status: '進行中',
    count: 5,
    done: false,
    tags: ['backend', 'urgent'],
    desc: '',
};

function makeGroup(logic: 'and' | 'or', conditions: FilterGroup['conditions']): FilterGroup {
    return { logic, conditions };
}

describe('evaluateFilter', () => {
    describe('eq / neq', () => {
        it('eq: 一致する', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'eq', value: '進行中' }]))).toBe(true);
        });

        it('eq: 不一致', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'eq', value: '完了' }]))).toBe(false);
        });

        it('neq: 不一致→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'neq', value: '完了' }]))).toBe(true);
        });

        it('neq: 一致→false', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'neq', value: '進行中' }]))).toBe(false);
        });
    });

    describe('数値比較', () => {
        it('gt: 大きい', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'count', operator: 'gt', value: 3 }]))).toBe(true);
        });

        it('gt: 等しい→false', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'count', operator: 'gt', value: 5 }]))).toBe(false);
        });

        it('gte: 等しい→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'count', operator: 'gte', value: 5 }]))).toBe(true);
        });

        it('lt: 小さい', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'count', operator: 'lt', value: 10 }]))).toBe(true);
        });

        it('lte: 等しい→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'count', operator: 'lte', value: 5 }]))).toBe(true);
        });

        it('非数値フィールドのgt→false', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'gt', value: 1 }]))).toBe(false);
        });
    });

    describe('文字列比較', () => {
        it('contains: 部分一致', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'title', operator: 'contains', value: 'API' }]))).toBe(true);
        });

        it('not_contains: 不一致', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'title', operator: 'not_contains', value: 'DB' }]))).toBe(true);
        });

        it('starts_with: 前方一致', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'title', operator: 'starts_with', value: 'API' }]))).toBe(true);
        });

        it('ends_with: 後方一致', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'title', operator: 'ends_with', value: '実装' }]))).toBe(true);
        });
    });

    describe('is_empty / is_not_empty', () => {
        it('is_empty: 空文字→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'desc', operator: 'is_empty' }]))).toBe(true);
        });

        it('is_empty: 値あり→false', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'is_empty' }]))).toBe(false);
        });

        it('is_empty: undefined→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'nonexistent', operator: 'is_empty' }]))).toBe(true);
        });

        it('is_empty: 空配列→true', () => {
            const c = { ...card, emptyArr: [] };
            expect(evaluateFilter(c, makeGroup('and', [{ key: 'emptyArr', operator: 'is_empty' }]))).toBe(true);
        });

        it('is_not_empty: 値あり→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'title', operator: 'is_not_empty' }]))).toBe(true);
        });
    });

    describe('array_includes / array_not_includes', () => {
        it('array_includes: 含む', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'tags', operator: 'array_includes', value: 'urgent' }]))).toBe(true);
        });

        it('array_includes: 含まない', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'tags', operator: 'array_includes', value: 'frontend' }]))).toBe(false);
        });

        it('array_includes: 非配列→false', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'array_includes', value: '進行中' }]))).toBe(false);
        });

        it('array_not_includes: 含まない→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'tags', operator: 'array_not_includes', value: 'frontend' }]))).toBe(true);
        });

        it('array_not_includes: 非配列→true', () => {
            expect(evaluateFilter(card, makeGroup('and', [{ key: 'status', operator: 'array_not_includes', value: '進行中' }]))).toBe(true);
        });
    });

    describe('AND/OR グループ', () => {
        it('AND: 全条件一致→true', () => {
            const filter = makeGroup('and', [
                { key: 'status', operator: 'eq', value: '進行中' },
                { key: 'count', operator: 'gt', value: 3 },
            ]);
            expect(evaluateFilter(card, filter)).toBe(true);
        });

        it('AND: 一部不一致→false', () => {
            const filter = makeGroup('and', [
                { key: 'status', operator: 'eq', value: '進行中' },
                { key: 'count', operator: 'gt', value: 10 },
            ]);
            expect(evaluateFilter(card, filter)).toBe(false);
        });

        it('OR: いずれか一致→true', () => {
            const filter = makeGroup('or', [
                { key: 'status', operator: 'eq', value: '完了' },
                { key: 'count', operator: 'gt', value: 3 },
            ]);
            expect(evaluateFilter(card, filter)).toBe(true);
        });

        it('OR: 全不一致→false', () => {
            const filter = makeGroup('or', [
                { key: 'status', operator: 'eq', value: '完了' },
                { key: 'count', operator: 'gt', value: 10 },
            ]);
            expect(evaluateFilter(card, filter)).toBe(false);
        });

        it('ネストしたグループ', () => {
            const filter = makeGroup('and', [
                { key: 'status', operator: 'eq', value: '進行中' },
                makeGroup('or', [
                    { key: 'count', operator: 'gt', value: 10 },
                    { key: 'tags', operator: 'array_includes', value: 'urgent' },
                ]),
            ]);
            expect(evaluateFilter(card, filter)).toBe(true);
        });
    });
});
