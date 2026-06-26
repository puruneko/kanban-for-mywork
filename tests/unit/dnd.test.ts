import { describe, it, expect, vi, beforeEach } from 'vitest';
import { findInsertIndex, findTargetLane } from '../../src/lib/utils/dnd.js';
import type { LaneRegistration } from '../../src/lib/utils/dnd.js';

function mockRect(rect: { top: number; bottom: number; left: number; right: number }) {
    return {
        top: rect.top, bottom: rect.bottom,
        left: rect.left, right: rect.right,
        width: rect.right - rect.left, height: rect.bottom - rect.top,
        x: rect.left, y: rect.top,
        toJSON: () => ({}),
    } as DOMRect;
}

function makeBodyEl(cardRects: { top: number; height: number }[]): HTMLElement {
    const el = document.createElement('div');
    for (const rect of cardRects) {
        const card = document.createElement('div');
        card.setAttribute('data-card-id', `card-${Math.random()}`);
        vi.spyOn(card, 'getBoundingClientRect').mockReturnValue(
            mockRect({ top: rect.top, bottom: rect.top + rect.height, left: 0, right: 200 })
        );
        el.appendChild(card);
    }
    return el;
}

function makeLaneRegistration(
    laneId: string,
    hitRect: { top: number; bottom: number; left: number; right: number },
    groupId: string | undefined = undefined
): LaneRegistration {
    const hitEl = document.createElement('div');
    vi.spyOn(hitEl, 'getBoundingClientRect').mockReturnValue(mockRect(hitRect));
    const bodyEl = document.createElement('div');
    return { laneId, groupId, hitEl, bodyEl };
}

// グループモードでは "${groupId ?? ''}::${laneId}" を複合キーとして使用
function makeRegistry(entries: Array<[string, LaneRegistration]>): Map<string, LaneRegistration> {
    return new Map(entries);
}

describe('findInsertIndex', () => {
    it('カードが1枚もない場合は 0 を返す', () => {
        const el = document.createElement('div');
        expect(findInsertIndex(el, 100)).toBe(0);
    });

    it('先頭カードの midpoint より上にドロップ → index 0', () => {
        const el = makeBodyEl([{ top: 100, height: 40 }]);
        expect(findInsertIndex(el, 110)).toBe(0);
    });

    it('先頭カードの midpoint より下にドロップ → index 1（末尾）', () => {
        const el = makeBodyEl([{ top: 100, height: 40 }]);
        expect(findInsertIndex(el, 130)).toBe(1);
    });

    it('2枚のカードの間にドロップ', () => {
        const el = makeBodyEl([
            { top: 100, height: 40 },
            { top: 160, height: 40 },
        ]);
        expect(findInsertIndex(el, 150)).toBe(1);
    });

    it('全カードより下にドロップ → カード数と同じindex（末尾）', () => {
        const el = makeBodyEl([
            { top: 100, height: 40 },
            { top: 160, height: 40 },
        ]);
        expect(findInsertIndex(el, 300)).toBe(2);
    });
});

describe('findTargetLane', () => {
    let registry: Map<string, LaneRegistration>;

    beforeEach(() => {
        registry = new Map();
    });

    it('ポインターがどのレーンにも重ならない場合は null', () => {
        registry.set('::lane-a', makeLaneRegistration('lane-a', { top: 100, bottom: 400, left: 0, right: 280 }));
        expect(findTargetLane(registry, 500, 200, undefined, true)).toBeNull();
    });

    it('ポインターが重なるレーンを返す', () => {
        registry.set('::lane-a', makeLaneRegistration('lane-a', { top: 100, bottom: 400, left: 0, right: 280 }));
        const result = findTargetLane(registry, 100, 200, undefined, true);
        expect(result).not.toBeNull();
        expect(result!.laneId).toBe('lane-a');
    });

    it('ヘッダー領域（ボディ上部）でもヒットする', () => {
        registry.set('::lane-a', makeLaneRegistration('lane-a', { top: 50, bottom: 400, left: 0, right: 280 }));
        const result = findTargetLane(registry, 100, 70, undefined, true);
        expect(result).not.toBeNull();
        expect(result!.laneId).toBe('lane-a');
    });

    it('allowCrossGroupMove=false のとき異なるグループのレーンはスキップ', () => {
        registry.set('group-B::lane-a', makeLaneRegistration('lane-a', { top: 100, bottom: 400, left: 0, right: 280 }, 'group-B'));
        const result = findTargetLane(registry, 100, 200, 'group-A', false);
        expect(result).toBeNull();
    });

    it('allowCrossGroupMove=false でも同じグループのレーンはヒット', () => {
        registry.set('group-A::lane-a', makeLaneRegistration('lane-a', { top: 100, bottom: 400, left: 0, right: 280 }, 'group-A'));
        const result = findTargetLane(registry, 100, 200, 'group-A', false);
        expect(result).not.toBeNull();
        expect(result!.laneId).toBe('lane-a');
    });

    it('allowCrossGroupMove=true なら別グループのレーンもヒット', () => {
        registry.set('group-B::lane-b', makeLaneRegistration('lane-b', { top: 100, bottom: 400, left: 0, right: 280 }, 'group-B'));
        const result = findTargetLane(registry, 100, 200, 'group-A', true);
        expect(result).not.toBeNull();
        expect(result!.laneId).toBe('lane-b');
    });

    it('グループなしモード（groupId=undefined）でも allowCrossGroupMove=false で全レーンヒット', () => {
        registry.set('::lane-a', makeLaneRegistration('lane-a', { top: 100, bottom: 400, left: 0, right: 280 }, undefined));
        const result = findTargetLane(registry, 100, 200, undefined, false);
        expect(result).not.toBeNull();
    });

    it('グループモード: 複数グループに同じ lane-id があっても個別にヒットテストできる', () => {
        // グループ A の wip レーン: left=0..280, グループ B の wip レーン: left=300..580
        registry.set('group-A::wip', makeLaneRegistration('wip', { top: 100, bottom: 400, left: 0, right: 280 }, 'group-A'));
        registry.set('group-B::wip', makeLaneRegistration('wip', { top: 100, bottom: 400, left: 300, right: 580 }, 'group-B'));

        // グループ A の wip にヒット
        const hitA = findTargetLane(registry, 100, 200, 'group-A', false);
        expect(hitA).not.toBeNull();
        expect(hitA!.laneId).toBe('wip');
        expect(hitA!.groupId).toBe('group-A');

        // グループ B の wip にヒット（allowCrossGroupMove=true 時）
        const hitB = findTargetLane(registry, 400, 200, 'group-A', true);
        expect(hitB).not.toBeNull();
        expect(hitB!.laneId).toBe('wip');
        expect(hitB!.groupId).toBe('group-B');
    });
});
