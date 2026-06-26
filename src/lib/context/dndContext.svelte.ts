import type { CardData } from '../models/card.js';
import { findTargetLane, createGhost, moveGhost, destroyGhost } from '../utils/dnd.js';
import type { LaneRegistration } from '../utils/dnd.js';

export const DND_CONTEXT_KEY = Symbol('kanban-dnd');

export type DndCommitCallback = (args: {
    card: CardData;
    sourceLaneId: string;
    targetLaneId: string;
    /** true: 異なるレーンへ移動（状態変化あり）。false: 同一レーンへのドロップ。 */
    stateChanged: boolean;
}) => void;

export type LastDrop = {
    cardId: string;
    targetLaneId: string;
    targetGroupId: string | undefined;
    insertIndex: number;
};

/** ポインタがこの距離（px）以上動いたらドラッグと判定する */
const DRAG_THRESHOLD = 6;

export function createDndContext() {
    let phase = $state<'idle' | 'dragging'>('idle');
    let draggedCardId = $state<string | null>(null);
    let sourceLaneId = $state<string | null>(null);
    let sourceGroupId = $state<string | undefined>(undefined);
    let targetLaneId = $state<string | null>(null);
    let targetGroupId = $state<string | undefined>(undefined);
    let insertIndex = $state<number | null>(null);
    let lastDrop = $state<LastDrop | null>(null);

    // Non-reactive: dragging が確定した後に使う
    let _card: CardData | null = null;
    let _ghostEl: HTMLElement | null = null;
    let _boardEl: HTMLElement | null = null;
    let _offsetX = 0;
    let _offsetY = 0;
    const _registry = new Map<string, LaneRegistration>();

    // ペンディング状態（pointerdown 後、しきい値を超えるまで）
    let _isPending = false;
    let _pendingCard: CardData | null = null;
    let _pendingLaneId: string | null = null;
    let _pendingGroupId: string | undefined = undefined;
    let _pendingCardEl: HTMLElement | null = null;
    let _startX = 0;
    let _startY = 0;

    function setBoardEl(el: HTMLElement): void {
        _boardEl = el;
    }

    function registerLane(
        laneId: string,
        groupId: string | undefined,
        hitEl: HTMLElement,
        bodyEl: HTMLElement
    ): void {
        const key = `${groupId ?? ''}::${laneId}`;
        _registry.set(key, { laneId, groupId, hitEl, bodyEl });
    }

    function unregisterLane(laneId: string, groupId: string | undefined): void {
        const key = `${groupId ?? ''}::${laneId}`;
        _registry.delete(key);
    }

    /**
     * pointerdown でペンディング状態に遷移する。
     * ゴーストは作らず、ポインタキャプチャのみ設定する。
     * updateDrag がしきい値超えを検出したタイミングでドラッグを開始する。
     */
    function startDrag(
        card: CardData,
        laneId: string,
        groupId: string | undefined,
        cardEl: HTMLElement,
        e: PointerEvent
    ): void {
        if (!_boardEl) return;
        _isPending = true;
        _pendingCard = card;
        _pendingLaneId = laneId;
        _pendingGroupId = groupId;
        _pendingCardEl = cardEl;
        _startX = e.clientX;
        _startY = e.clientY;
        // ポインタをキャプチャしてカード外でも pointermove を受け取る
        _boardEl.setPointerCapture(e.pointerId);
    }

    /** しきい値超え時にペンディングから実ドラッグへ昇格する */
    function _activateDrag(currentX: number, currentY: number): void {
        if (!_pendingCard || !_pendingCardEl || !_boardEl) return;
        const { ghostEl, offsetX, offsetY } = createGhost(
            _pendingCardEl,
            _boardEl,
            _startX,
            _startY
        );
        // ゴーストを現在位置へ即座に移動
        moveGhost(ghostEl, _boardEl, currentX, currentY, offsetX, offsetY);

        _card = _pendingCard;
        _ghostEl = ghostEl;
        _offsetX = offsetX;
        _offsetY = offsetY;

        phase = 'dragging';
        draggedCardId = _pendingCard.id;
        sourceLaneId = _pendingLaneId;
        sourceGroupId = _pendingGroupId;
        targetLaneId = null;
        targetGroupId = undefined;
        insertIndex = null;

        _clearPending();
    }

    function updateDrag(e: PointerEvent, allowCrossGroupMove: boolean): void {
        if (_isPending) {
            const dx = e.clientX - _startX;
            const dy = e.clientY - _startY;
            if (dx * dx + dy * dy >= DRAG_THRESHOLD * DRAG_THRESHOLD) {
                _activateDrag(e.clientX, e.clientY);
                // phase が 'dragging' になったので下の処理へ続く
            } else {
                return; // まだしきい値未到達
            }
        }
        if (phase !== 'dragging' || !_ghostEl || !_boardEl) return;
        moveGhost(_ghostEl, _boardEl, e.clientX, e.clientY, _offsetX, _offsetY);

        const hit = findTargetLane(_registry, e.clientX, e.clientY, sourceGroupId, allowCrossGroupMove);
        const newTarget = hit?.laneId ?? null;
        const newTargetGroup = hit?.groupId;
        const newIndex = hit?.insertIndex ?? null;

        if (newTarget !== targetLaneId) targetLaneId = newTarget;
        if (newTargetGroup !== targetGroupId) targetGroupId = newTargetGroup;
        if (newIndex !== insertIndex) insertIndex = newIndex;
    }

    function commitDrop(callback: DndCommitCallback): void {
        if (_isPending) {
            // しきい値に達しなかった（クリック）→ DnD イベントなし
            _clearPending();
            return;
        }
        if (phase !== 'dragging' || !_card || !sourceLaneId) {
            cancelDrag();
            return;
        }
        const card = _card;
        const srcId = sourceLaneId;
        const tgtId = targetLaneId;
        const tgtGroupId = targetGroupId;
        const tgtIndex = insertIndex;

        _cleanup();

        if (tgtId) {
            lastDrop = {
                cardId: card.id,
                targetLaneId: tgtId,
                targetGroupId: tgtGroupId,
                insertIndex: tgtIndex ?? 0,
            };
            // 有効なドロップ先があれば常にコールバックを呼ぶ（同一レーンも含む）
            callback({ card, sourceLaneId: srcId, targetLaneId: tgtId, stateChanged: tgtId !== srcId });
        }
    }

    function cancelDrag(): void {
        if (_isPending) {
            _clearPending();
            return;
        }
        _cleanup();
    }

    function clearLastDrop(): void {
        lastDrop = null;
    }

    function _clearPending(): void {
        _isPending = false;
        _pendingCard = null;
        _pendingLaneId = null;
        _pendingGroupId = undefined;
        _pendingCardEl = null;
    }

    function _cleanup(): void {
        if (_ghostEl) { destroyGhost(_ghostEl); _ghostEl = null; }
        _card = null;
        phase = 'idle';
        draggedCardId = null;
        sourceLaneId = null;
        sourceGroupId = undefined;
        targetLaneId = null;
        targetGroupId = undefined;
        insertIndex = null;
    }

    return {
        get phase() { return phase; },
        get draggedCardId() { return draggedCardId; },
        get sourceLaneId() { return sourceLaneId; },
        get sourceGroupId() { return sourceGroupId; },
        get targetLaneId() { return targetLaneId; },
        get targetGroupId() { return targetGroupId; },
        get insertIndex() { return insertIndex; },
        get lastDrop() { return lastDrop; },
        setBoardEl,
        registerLane,
        unregisterLane,
        startDrag,
        updateDrag,
        commitDrop,
        cancelDrag,
        clearLastDrop,
    };
}

export type DndContext = ReturnType<typeof createDndContext>;
