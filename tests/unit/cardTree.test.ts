import { describe, it, expect } from 'vitest';
import {
    buildChildrenMap, hasChildren, getChildren, isRootCard, getAffiliationLabels,
    getDisplayedAffiliation,
} from '../../src/lib/utils/cardTree.js';
import { resolveHierarchyGroupId, UNGROUPED_ID } from '../../src/lib/utils/cardDistribution.js';
import type { HierarchySegment } from '../../src/lib/models/card.js';
import type { CardData } from '../../src/lib/models/card.js';

const cards: CardData[] = [
    { id: 'A' },
    { id: 'a1', parentId: 'A' },
    { id: 'a2', parentId: 'A' },
    { id: 'a1x', parentId: 'a1' },
    { id: 'orphan', parentId: 'NOPE' }, // 存在しない親 → 最上位扱い
    { id: 'H', hierarchy: [{ type: 'heading', level: 1, name: 'S1' }, { type: 'unit', name: 'U1' }] },
];

describe('buildChildrenMap', () => {
    it('A の子は [a1, a2]', () => {
        const map = buildChildrenMap(cards);
        expect(map.get('A')?.map(c => c.id)).toEqual(['a1', 'a2']);
    });

    it('a1 の子は [a1x]', () => {
        const map = buildChildrenMap(cards);
        expect(map.get('a1')?.map(c => c.id)).toEqual(['a1x']);
    });

    it('undefined キーに A・orphan・H が含まれる', () => {
        const map = buildChildrenMap(cards);
        const rootIds = map.get(undefined)?.map(c => c.id) ?? [];
        expect(rootIds).toContain('A');
        expect(rootIds).toContain('orphan');
        expect(rootIds).toContain('H');
    });

    it('存在しない parentId のキーは作られない', () => {
        const map = buildChildrenMap(cards);
        expect(map.has('NOPE')).toBe(false);
    });

    it('空配列でも正常動作する', () => {
        const map = buildChildrenMap([]);
        expect(map.size).toBe(0);
    });
});

describe('hasChildren', () => {
    it('A=true', () => {
        const map = buildChildrenMap(cards);
        expect(hasChildren(cards.find(c => c.id === 'A')!, map)).toBe(true);
    });

    it('a2=false', () => {
        const map = buildChildrenMap(cards);
        expect(hasChildren(cards.find(c => c.id === 'a2')!, map)).toBe(false);
    });
});

describe('getChildren', () => {
    it('A → 2 件', () => {
        const map = buildChildrenMap(cards);
        expect(getChildren(cards.find(c => c.id === 'A')!, map)).toHaveLength(2);
    });

    it('a2 → 0 件', () => {
        const map = buildChildrenMap(cards);
        expect(getChildren(cards.find(c => c.id === 'a2')!, map)).toHaveLength(0);
    });
});

describe('isRootCard', () => {
    const allIds = new Set(cards.map(c => c.id));

    it('A=true', () => {
        expect(isRootCard(cards.find(c => c.id === 'A')!, allIds)).toBe(true);
    });

    it('a1=false', () => {
        expect(isRootCard(cards.find(c => c.id === 'a1')!, allIds)).toBe(false);
    });

    it('orphan=true（親不在）', () => {
        expect(isRootCard(cards.find(c => c.id === 'orphan')!, allIds)).toBe(true);
    });
});

describe('getDisplayedAffiliation', () => {
    const h: HierarchySegment[] = [
        { type: 'heading', level: 1, name: 'H1' },
        { type: 'unit', name: 'U1' },
        { type: 'heading', level: 2, name: 'H2' },
        { type: 'unit', name: 'U2' },
    ];

    it('isHierarchyMode=false のとき全段の name を返す', () => {
        expect(getDisplayedAffiliation(h, false, 1, false)).toEqual(['H1', 'U1', 'H2', 'U2']);
    });

    it('hierarchy が空のとき空配列', () => {
        expect(getDisplayedAffiliation([], true, 1, false)).toEqual([]);
    });

    it('headingLevel=1, showUnits=false → H1 を消費し残りを返す', () => {
        expect(getDisplayedAffiliation(h, true, 1, false)).toEqual(['U1', 'H2', 'U2']);
    });

    it('headingLevel=1, showUnits=true → H1+U1 を消費し残りを返す', () => {
        expect(getDisplayedAffiliation(h, true, 1, true)).toEqual(['H2', 'U2']);
    });

    it('headingLevel=2, showUnits=false → H1+H2 を消費し残りを返す', () => {
        expect(getDisplayedAffiliation(h, true, 2, false)).toEqual(['U1', 'U2']);
    });

    it('headingLevel=2, showUnits=true → H1+U1+H2+U2 を消費し空配列', () => {
        expect(getDisplayedAffiliation(h, true, 2, true)).toEqual([]);
    });

    it('headingLevel が段数を超えるとき存在する heading のみ消費する', () => {
        expect(getDisplayedAffiliation(h, true, 5, false)).toEqual(['U1', 'U2']);
    });

    it('resolveHierarchyGroupId と採用段数が一致する（headingLevel=1, showUnits=false）', () => {
        const consumed = h.length - getDisplayedAffiliation(h, true, 1, false).length;
        const groupId = resolveHierarchyGroupId(h, 1, false);
        const groupParts = groupId === UNGROUPED_ID ? [] : groupId.split(' / ');
        expect(consumed).toBe(groupParts.length);
    });

    it('resolveHierarchyGroupId と採用段数が一致する（headingLevel=1, showUnits=true）', () => {
        const consumed = h.length - getDisplayedAffiliation(h, true, 1, true).length;
        const groupId = resolveHierarchyGroupId(h, 1, true);
        const groupParts = groupId === UNGROUPED_ID ? [] : groupId.split(' / ');
        expect(consumed).toBe(groupParts.length);
    });

    it('resolveHierarchyGroupId と採用段数が一致する（headingLevel=2, showUnits=true）', () => {
        const consumed = h.length - getDisplayedAffiliation(h, true, 2, true).length;
        const groupId = resolveHierarchyGroupId(h, 2, true);
        const groupParts = groupId === UNGROUPED_ID ? [] : groupId.split(' / ');
        expect(consumed).toBe(groupParts.length);
    });
});

describe('getAffiliationLabels', () => {
    it('H → [S1, U1]', () => {
        expect(getAffiliationLabels(cards.find(c => c.id === 'H')!)).toEqual(['S1', 'U1']);
    });

    it('A → [] (hierarchy 未設定)', () => {
        expect(getAffiliationLabels(cards.find(c => c.id === 'A')!)).toEqual([]);
    });

    it('hierarchy が空配列の場合は空配列', () => {
        expect(getAffiliationLabels({ id: 'z', hierarchy: [] })).toEqual([]);
    });
});
