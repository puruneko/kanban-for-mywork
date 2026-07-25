<script lang="ts">
    import { getContext } from 'svelte';
    import { flip } from 'svelte/animate';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { LaneDefinition } from '../models/lane.js';
    import { DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import type { DndContext } from '../context/dndContext.svelte.js';
    import { BOARD_CONTEXT_KEY } from '../context/boardContext.js';
    import type { BoardContext } from '../context/boardContext.js';
    import KanbanCard from './KanbanCard.svelte';
    import KanbanCardGroup from './KanbanCardGroup.svelte';

    type Props = {
        lane: LaneDefinition;
        cards: CardData[];
        cardSnippet?: Snippet<[CardData]>;
        headerSnippet?: Snippet<[LaneDefinition]>;
        /** 内部用: グループモード時のグループID */
        groupId?: string;
        /** グループモード時は false にして KanbanGroup 側の sticky ヘッダーバーに委ねる */
        showHeader?: boolean;
    };

    const { lane, cards, cardSnippet, headerSnippet, groupId, showHeader = true }: Props = $props();

    const dnd = getContext<DndContext>(DND_CONTEXT_KEY);
    const boardCtx = getContext<BoardContext | undefined>(BOARD_CONTEXT_KEY);

    type RenderItem =
        | { kind: 'root'; card: CardData; childCards: CardData[] }
        | { kind: 'generated'; card: CardData };

    let laneEl: HTMLElement | null = $state(null);
    let laneBodyEl: HTMLElement | null = $state(null);

    // グループモードでは同じ lane.id が複数グループに存在するため groupId も渡す
    $effect(() => {
        if (!laneEl || !laneBodyEl) return;
        const lid = lane.id;
        const gid = groupId;
        dnd.registerLane(lid, gid, laneEl, laneBodyEl);
        return () => dnd.unregisterLane(lid, gid);
    });

    // --- ドロップ後の順序保持 ---
    // _stableOrder: カード ID の配列。非リアクティブで循環依存を防ぐ。
    let _stableOrder: string[] = cards.map(c => c.id);
    // stableCards: テンプレートに渡すリアクティブな値
    let stableCards = $state<CardData[]>([...cards]);

    $effect(() => {
        // dnd.lastDrop を先頭で読み、同一レーンドロップ時のリアクティブ追跡を確立する
        const drop = dnd.lastDrop;
        const cardMap = new Map(cards.map(c => [c.id, c]));
        const incomingIds = new Set(cards.map(c => c.id));
        const currentIds = new Set(_stableOrder);

        const arrived = cards.map(c => c.id).filter(id => !currentIds.has(id));

        if (arrived.length === 0) {
            // 同一レーン内ドロップ: cards prop は変わらないが順序を更新する
            const isSameLaneDrop =
                drop !== null &&
                drop.targetLaneId === lane.id &&
                drop.targetGroupId === groupId &&
                incomingIds.has(drop.cardId) &&
                currentIds.has(drop.cardId);

            if (isSameLaneDrop) {
                // ゴーストカードが DOM に残った状態で insertIndex が算出されているため、
                // ゴーストの元インデックスより後方の場合は 1 減算して補正する
                const ghostIdx = _stableOrder.indexOf(drop.cardId);
                let adjustedIdx = drop.insertIndex;
                if (ghostIdx !== -1 && ghostIdx < adjustedIdx) adjustedIdx--;
                const others = _stableOrder.filter(id => incomingIds.has(id) && id !== drop.cardId);
                const insertIdx = Math.min(adjustedIdx, others.length);
                _stableOrder = [...others.slice(0, insertIdx), drop.cardId, ...others.slice(insertIdx)];
                dnd.clearLastDrop();
            } else {
                _stableOrder = _stableOrder.filter(id => incomingIds.has(id));
            }
            stableCards = _stableOrder.map(id => cardMap.get(id)!);
            return;
        }

        // 新しいカードが到着: DnD ドロップか外部追加かを判定
        // グループモードでは targetGroupId まで一致確認して正しいレーンインスタンスを特定
        const isDropTarget =
            drop?.targetLaneId === lane.id &&
            drop?.targetGroupId === groupId &&
            arrived.includes(drop.cardId);

        if (isDropTarget) {
            const others = _stableOrder.filter(id => incomingIds.has(id) && id !== drop!.cardId);
            const insertIdx = Math.min(drop!.insertIndex, others.length);
            const otherArrived = arrived.filter(id => id !== drop!.cardId);
            _stableOrder = [
                ...others.slice(0, insertIdx),
                drop!.cardId,
                ...others.slice(insertIdx),
                ...otherArrived,
            ];
            dnd.clearLastDrop();
        } else {
            // 外部からの追加（フィルター変更など）は末尾に追加
            _stableOrder = [..._stableOrder.filter(id => incomingIds.has(id)), ...arrived];
        }
        stableCards = _stableOrder.map(id => cardMap.get(id)!);
    });

    // ルートカード + 展開で生成されるカードグループをフラットに並べた描画リスト（0025）
    const renderItems = $derived((): RenderItem[] => {
        const cg = boardCtx?.cardGroupDisplay ?? false;
        const items: RenderItem[] = [];
        for (const card of stableCards) {
            const childCards = boardCtx?.getChildCards(card.id) ?? [];
            items.push({ kind: 'root', card, childCards });
            if (cg) {
                for (const g of (boardCtx?.getGeneratedGroups(card.id) ?? [])) {
                    items.push({ kind: 'generated', card: g });
                }
            }
        }
        return items;
    });

    // ドラッグ中にこのレーンがドラッグ元かどうか（ゴースト表示判定に使用）
    const isSourceDuringDrag = $derived(
        dnd.phase === 'dragging' &&
        dnd.sourceLaneId === lane.id &&
        dnd.sourceGroupId === groupId
    );

    // --- 挿入インジケーター（絶対座標オーバーレイ）---
    // PLACEHOLDER を card リストに挿入するとカードが上下にずれるため、
    // DOM 座標から計算した top 値で絶対配置する。
    let insertIndicatorY = $state<number | null>(null);

    $effect(() => {
        const isTarget =
            dnd.phase === 'dragging' &&
            dnd.targetLaneId === lane.id &&
            dnd.targetGroupId === groupId;

        if (!isTarget || dnd.insertIndex === null || !laneBodyEl) {
            insertIndicatorY = null;
            return;
        }

        const idx = dnd.insertIndex;
        const cardEls = Array.from(laneBodyEl.querySelectorAll('[data-lane-item]')) as HTMLElement[];
        const prevCard = idx > 0 ? (cardEls[idx - 1] ?? null) : null;
        const nextCard = cardEls[idx] ?? null;

        if (!prevCard && !nextCard) {
            insertIndicatorY = 0;
        } else if (!prevCard) {
            insertIndicatorY = nextCard!.offsetTop;
        } else if (!nextCard) {
            insertIndicatorY = prevCard.offsetTop + prevCard.offsetHeight;
        } else {
            // 前後カードの gap 中点に配置
            insertIndicatorY = Math.round(
                (prevCard.offsetTop + prevCard.offsetHeight + nextCard.offsetTop) / 2
            );
        }
    });
</script>

<div class="kanban-lane" data-lane-id={lane.id} bind:this={laneEl}>
    {#if showHeader}
        <div class="kanban-lane-header">
            {#if headerSnippet}
                {@render headerSnippet(lane)}
            {:else}
                <span class="kanban-lane-title">{lane.title}</span>
                <span class="kanban-lane-count">{stableCards.length}</span>
            {/if}
        </div>
    {/if}
    <div class="kanban-lane-body" bind:this={laneBodyEl}>
        {#each renderItems() as item (item.kind === 'root' ? item.card.id : 'gen-' + item.card.id)}
            <div animate:flip={{ duration: 150 }} data-lane-item={item.kind === 'root' ? '' : undefined}>
                {#if item.kind === 'generated'}
                    <KanbanCardGroup
                        parentCard={item.card}
                        cards={boardCtx?.getChildCards(item.card.id) ?? []}
                        {cardSnippet}
                        sourceLaneId={lane.id}
                        {groupId}
                        generated={true}
                    />
                {:else if item.card.id === dnd.draggedCardId && isSourceDuringDrag}
                    <div class="kanban-card-source-ghost">
                        {#if (boardCtx?.cardGroupDisplay ?? false) && item.childCards.length > 0}
                            <KanbanCardGroup parentCard={item.card} cards={item.childCards} {cardSnippet} sourceLaneId={lane.id} {groupId} generated={false} />
                        {:else}
                            <KanbanCard card={item.card} {cardSnippet} sourceLaneId={lane.id} {groupId} childCards={item.childCards} />
                        {/if}
                    </div>
                {:else if (boardCtx?.cardGroupDisplay ?? false) && item.childCards.length > 0}
                    <KanbanCardGroup parentCard={item.card} cards={item.childCards} {cardSnippet} sourceLaneId={lane.id} {groupId} generated={false} />
                {:else}
                    <KanbanCard card={item.card} {cardSnippet} sourceLaneId={lane.id} {groupId} childCards={item.childCards} />
                {/if}
            </div>
        {/each}
        {#if insertIndicatorY !== null}
            <div
                class="kanban-insertion-indicator"
                style="top: {insertIndicatorY}px"
                aria-hidden="true"
            ></div>
        {/if}
    </div>
</div>

<style>
    .kanban-lane {
        /* box-sizing: border-box にすることで getBoundingClientRect().width が
         * CSS の width 値と一致し、KanbanGroup の ResizeObserver 計測と整合する。 */
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        width: var(--kanban-lane-width, 280px);
        min-width: var(--kanban-lane-width, 280px);
        flex-shrink: 0;
        background: var(--kanban-lane-bg, #f8fafc);
        border: 1px solid var(--kanban-lane-border, #e2e8f0);
        border-radius: var(--kanban-lane-radius, 8px);
        overflow: hidden;
    }

    .kanban-lane-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 10px 14px;
        background: var(--kanban-lane-header-bg, #f1f5f9);
        border-bottom: 1px solid var(--kanban-lane-border, #e2e8f0);
        font-weight: 600;
    }

    .kanban-lane-title {
        font-size: 0.9rem;
        color: var(--kanban-lane-title-color, #334155);
    }

    .kanban-lane-count {
        font-size: 0.75rem;
        background: var(--kanban-lane-count-bg, #e2e8f0);
        color: var(--kanban-lane-count-color, #64748b);
        border-radius: 10px;
        padding: 1px 7px;
        min-width: 22px;
        text-align: center;
    }

    .kanban-lane-body {
        display: flex;
        flex-direction: column;
        gap: var(--kanban-card-gap, 8px);
        padding: var(--kanban-lane-padding, 10px);
        flex: 1;
        min-height: 60px;
        max-height: var(--kanban-lane-body-max-height, none);
        overflow-y: auto;
        position: relative;
    }

    .kanban-insertion-indicator {
        position: absolute;
        left: var(--kanban-lane-padding, 10px);
        right: var(--kanban-lane-padding, 10px);
        height: 3px;
        border-radius: 2px;
        background: var(--kanban-insertion-color, #3b82f6);
        pointer-events: none;
        transform: translateY(-50%);
        z-index: 10;
    }

    .kanban-card-source-ghost {
        opacity: 0.3;
        pointer-events: none;
    }
</style>
