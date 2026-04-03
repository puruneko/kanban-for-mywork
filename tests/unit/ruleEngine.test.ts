import { describe, it, expect } from 'vitest';
import { applyUpdateRules } from '../../src/lib/utils/ruleEngine.js';
import type { CardData } from '../../src/lib/models/card.js';

const baseCard: CardData = {
    id: 'card-1',
    title: 'テストカード',
    status: '未完了',
    count: 3,
    done: false,
    tags: ['tagA', 'tagB'],
};

describe('applyUpdateRules', () => {
    it('元のカードを変更しない（イミュータブル）', () => {
        const original = { ...baseCard };
        applyUpdateRules(baseCard, [{ type: 'set', key: 'status', value: '完了' }]);
        expect(baseCard).toEqual(original);
    });

    describe('set', () => {
        it('既存フィールドを上書きする', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'set', key: 'status', value: '進行中' }]);
            expect(card.status).toBe('進行中');
        });

        it('存在しないフィールドを作成する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'set', key: 'priority', value: '高' }]);
            expect(card.priority).toBe('高');
        });

        it('idフィールドも変更できる（利用側が管理）', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'set', key: 'id', value: 'new-id' }]);
            expect(card.id).toBe('new-id');
        });
    });

    describe('increment', () => {
        it('数値フィールドにdeltaを加算する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'increment', key: 'count', delta: 1 }]);
            expect(card.count).toBe(4);
        });

        it('未存在フィールドは0として加算する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'increment', key: 'newCount', delta: 5 }]);
            expect(card.newCount).toBe(5);
        });

        it('負のdeltaで減算できる', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'increment', key: 'count', delta: -2 }]);
            expect(card.count).toBe(1);
        });

        it('非数値フィールドは警告を出してスキップする', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'increment', key: 'status', delta: 1 }]);
            expect(card.status).toBe(baseCard.status);
            expect(warnings).toHaveLength(1);
            expect(warnings[0].message).toContain('数値ではありません');
        });
    });

    describe('decrement', () => {
        it('数値フィールドからdeltaを減算する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'decrement', key: 'count', delta: 2 }]);
            expect(card.count).toBe(1);
        });

        it('未存在フィールドは0から減算する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'decrement', key: 'newCount', delta: 3 }]);
            expect(card.newCount).toBe(-3);
        });

        it('非数値フィールドは警告を出してスキップする', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'decrement', key: 'title', delta: 1 }]);
            expect(card.title).toBe(baseCard.title);
            expect(warnings).toHaveLength(1);
        });
    });

    describe('delete', () => {
        it('フィールドを削除する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'delete', key: 'status' }]);
            expect('status' in card).toBe(false);
        });

        it('存在しないフィールドのdeleteはno-op', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'delete', key: 'nonexistent' }]);
            expect(card).toEqual(baseCard);
            expect(warnings).toHaveLength(0);
        });
    });

    describe('array_append', () => {
        it('配列に値を追加する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'array_append', key: 'tags', value: 'tagC' }]);
            expect(card.tags).toEqual(['tagA', 'tagB', 'tagC']);
        });

        it('未存在フィールドには新規配列を作成する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'array_append', key: 'newTags', value: 'tagX' }]);
            expect(card.newTags).toEqual(['tagX']);
        });

        it('重複値も追加できる', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'array_append', key: 'tags', value: 'tagA' }]);
            expect(card.tags).toEqual(['tagA', 'tagB', 'tagA']);
        });

        it('非配列フィールドは警告を出してスキップする', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'array_append', key: 'status', value: 'x' }]);
            expect(card.status).toBe(baseCard.status);
            expect(warnings).toHaveLength(1);
        });
    });

    describe('array_remove', () => {
        it('配列から最初の一致値を削除する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'array_remove', key: 'tags', value: 'tagA' }]);
            expect(card.tags).toEqual(['tagB']);
        });

        it('存在しない値のremoveはno-op', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'array_remove', key: 'tags', value: 'tagZ' }]);
            expect(card.tags).toEqual(['tagA', 'tagB']);
        });

        it('未存在フィールドはno-op', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'array_remove', key: 'nonexistent', value: 'x' }]);
            expect(card).toEqual(baseCard);
            expect(warnings).toHaveLength(0);
        });

        it('非配列フィールドはno-op', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'array_remove', key: 'status', value: '未完了' }]);
            expect(card).toEqual(baseCard);
            expect(warnings).toHaveLength(0);
        });
    });

    describe('toggle', () => {
        it('trueをfalseに反転する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'toggle', key: 'done' }]);
            expect(card.done).toBe(true);
        });

        it('未存在フィールドはfalse→trueに反転する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'toggle', key: 'newBool' }]);
            expect(card.newBool).toBe(true);
        });

        it('非booleanフィールドは警告を出してスキップする', () => {
            const { card, warnings } = applyUpdateRules(baseCard, [{ type: 'toggle', key: 'count' }]);
            expect(card.count).toBe(baseCard.count);
            expect(warnings).toHaveLength(1);
        });
    });

    describe('clear', () => {
        it('フィールドをnullにする', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'clear', key: 'status' }]);
            expect(card.status).toBeNull();
        });

        it('未存在フィールドにnullを設定する', () => {
            const { card } = applyUpdateRules(baseCard, [{ type: 'clear', key: 'newField' }]);
            expect(card.newField).toBeNull();
        });
    });

    describe('複数ルールの逐次適用', () => {
        it('複数ルールが順番に適用される', () => {
            const { card } = applyUpdateRules(baseCard, [
                { type: 'set', key: 'status', value: 'レビュー' },
                { type: 'increment', key: 'count', delta: 1 },
                { type: 'array_append', key: 'tags', value: 'reviewed' },
            ]);
            expect(card.status).toBe('レビュー');
            expect(card.count).toBe(4);
            expect(card.tags).toEqual(['tagA', 'tagB', 'reviewed']);
        });

        it('後のルールが前のルールの結果に作用する', () => {
            const { card } = applyUpdateRules(baseCard, [
                { type: 'set', key: 'count', value: 10 },
                { type: 'increment', key: 'count', delta: 5 },
            ]);
            expect(card.count).toBe(15);
        });

        it('複数の警告が集約される', () => {
            const { warnings } = applyUpdateRules(baseCard, [
                { type: 'increment', key: 'title', delta: 1 },
                { type: 'toggle', key: 'count' },
            ]);
            expect(warnings).toHaveLength(2);
        });
    });
});
