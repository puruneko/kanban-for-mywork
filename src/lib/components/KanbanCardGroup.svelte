<script lang="ts">
    import { getContext } from 'svelte';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import { BOARD_CONTEXT_KEY } from '../context/boardContext.js';
    import type { BoardContext } from '../context/boardContext.js';
    import { DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import type { DndContext } from '../context/dndContext.svelte.js';
    import CardAffiliation from './CardAffiliation.svelte';
    import KanbanCard from './KanbanCard.svelte';

    type Props = {
        parentCard: CardData;
        cards: CardData[];
        cardSnippet?: Snippet<[CardData]>;
        sourceLaneId: string;
        /** 内部用: このカードグループが属するグループID（グループモード時）。 */
        groupId?: string;
        /** 展開で生成されたカードグループ（点線枠・フォーカス強調対象）。ルートは false。 */
        generated?: boolean;
    };

    const { parentCard, cards, cardSnippet, sourceLaneId, groupId, generated = false }: Props = $props();

    const boardCtx = getContext<BoardContext | undefined>(BOARD_CONTEXT_KEY);
    const dnd = getContext<DndContext>(DND_CONTEXT_KEY);

    const affiliationLabels = $derived(boardCtx?.affiliationFor(parentCard) ?? []);
    const hasParent = $derived(!!parentCard.parentId);
    const isFocused = $derived(boardCtx?.focusedCardId === parentCard.id);

    let groupEl: HTMLElement | null = $state(null);

    // 生成カードグループのフォーカス強調とスクロール（0018-12）
    $effect(() => {
        if (!isFocused || !groupEl) return;
        groupEl.focus();
        groupEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

    const parentCardOfParent = $derived(
        hasParent && parentCard.parentId ? boardCtx?.getCard(parentCard.parentId) : undefined
    );
    const parentCardTitle = $derived(
        parentCardOfParent
            ? (typeof parentCardOfParent.title === 'string' ? parentCardOfParent.title : parentCardOfParent.id)
            : (parentCard.parentId ?? '')
    );

    function handleClose() {
        boardCtx?.toggleExpand(parentCard.id);
        if (parentCard.parentId) {
            boardCtx?.setFocusedCard(parentCard.parentId); // 0018-13
            boardCtx?.focusCardGroup(parentCard.parentId);
        } else {
            boardCtx?.setFocusedCard(undefined);
        }
    }

    function handlePointerDown(e: PointerEvent) {
        if (!groupEl) return;
        e.preventDefault();
        dnd.startDrag(parentCard, sourceLaneId, groupId, groupEl, e);
    }

    function getCardTitle(card: CardData): string {
        if (typeof card.title === 'string') return card.title;
        return card.id;
    }
</script>

<div
    class="kanban-card-group"
    class:kanban-card-group--generated={generated}
    class:kanban-card-group--focused={isFocused}
    data-card-group-id={parentCard.id}
    tabindex="-1"
    bind:this={groupEl}
    onpointerdown={handlePointerDown}
    onblur={() => boardCtx?.setFocusedCard(undefined)}
>
    <CardAffiliation labels={affiliationLabels} />

    <div class="kanban-card-group-nav">
        {#if hasParent && parentCard.parentId}
            {@const parentId = parentCard.parentId}
            <button
                class="kanban-card-group-parent-ref"
                onpointerdown={(e) => e.stopPropagation()}
                onclick={() => { boardCtx?.setFocusedCard(parentId); boardCtx?.focusCardGroup(parentId); }}
            >
                {parentCardTitle}
            </button>
        {/if}
        <button
            class="kanban-card-group-close"
            onpointerdown={(e) => e.stopPropagation()}
            onclick={handleClose}
            aria-label="集約"
        >×</button>
    </div>

    <div class="kanban-card-group-title">
        {getCardTitle(parentCard)}
    </div>

    <div class="kanban-card-group-body">
        {#each cards as card (card.id)}
            <KanbanCard
                {card}
                {cardSnippet}
                {sourceLaneId}
                childCards={boardCtx?.getChildCards(card.id) ?? []}
                compact={true}
                generated={true}
            />
        {/each}
    </div>
</div>

<style>
    /* ルート（generated=false）: 実線（通常カードと同じ）（0018-11） */
    .kanban-card-group {
        background: var(--kanban-card-bg, #ffffff);
        border: 1px solid var(--kanban-card-border, #e2e8f0);
        border-radius: var(--kanban-card-radius, 6px);
        padding: var(--kanban-card-padding, 10px 12px);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        outline: none;
        cursor: grab;
        user-select: none;
        touch-action: none;
    }

    .kanban-card-group:active {
        cursor: grabbing;
    }

    /* 生成カードグループ: 通常の2倍太・間隔の広い点線（BR-036） */
    .kanban-card-group--generated {
        border: 2px dashed var(--kanban-card-border, #e2e8f0); /* フォールバック */
        border-image: repeating-linear-gradient(
            to right,
            var(--kanban-card-border, #e2e8f0) 0,
            var(--kanban-card-border, #e2e8f0) 8px,
            transparent 8px,
            transparent 14px
        ) 2;
    }

    /* フォーカス強調: 通常の3倍太（BR-037）。生成の点線より優先して見せる（BR-038） */
    .kanban-card-group--focused {
        border-width: 3px !important;
        border-style: solid;
        border-color: var(--kanban-accent, #3b82f6);
        border-image: none !important;
    }

    .kanban-card-group-nav {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-bottom: 4px;
        min-height: 18px;
    }

    .kanban-card-group-parent-ref {
        font-size: 0.7rem;
        color: var(--kanban-accent, #3b82f6);
        background: none;
        border: none;
        cursor: pointer;
        padding: 0;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        flex: 1;
        min-width: 0;
        text-align: left;
        text-decoration: underline;
    }

    .kanban-card-group-close {
        margin-left: auto;
        background: none;
        border: none;
        font-size: 0.85rem;
        color: var(--kanban-text-muted, #94a3b8);
        cursor: pointer;
        padding: 0 2px;
        line-height: 1;
        flex-shrink: 0;
    }

    .kanban-card-group-close:hover {
        color: var(--kanban-danger, #ef4444);
    }

    .kanban-card-group-title {
        font-size: 0.85rem;
        font-weight: 500;
        color: var(--kanban-card-value-color, #1e293b);
        margin-bottom: 6px;
        padding-bottom: 6px;
        border-bottom: 1px solid var(--kanban-card-border, #e2e8f0);
    }

    .kanban-card-group-body {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }
</style>
