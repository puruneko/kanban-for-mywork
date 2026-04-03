<script lang="ts">
    import { dndzone, type DndEvent } from 'svelte-dnd-action';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { LaneDefinition } from '../models/lane.js';
    import type { CardMoveEvent } from '../models/events.js';
    import { applyUpdateRules } from '../utils/ruleEngine.js';
    import KanbanCard from './KanbanCard.svelte';

    type Props = {
        lane: LaneDefinition;
        cards: CardData[];
        allLanes: LaneDefinition[];
        cardSnippet?: Snippet<[CardData]>;
        onCardMove?: (event: CardMoveEvent) => void;
        onWarnings?: (warnings: CardMoveEvent['warnings']) => void;
        headerSnippet?: Snippet<[LaneDefinition]>;
    };

    const { lane, cards, allLanes, cardSnippet, onCardMove, onWarnings, headerSnippet }: Props = $props();

    // dndzone用のアイテム（idが必要）
    let items = $state<CardData[]>([]);

    $effect(() => {
        items = cards.map(c => ({ ...c }));
    });

    function handleConsider(e: CustomEvent<DndEvent<CardData>>) {
        items = e.detail.items;
    }

    function handleFinalize(e: CustomEvent<DndEvent<CardData>>) {
        const newItems = e.detail.items;
        const draggedId = e.detail.info.id;

        // 新たに追加されたカード（他レーンから移動してきた）を検出
        const wasHere = new Set(cards.map(c => c.id));
        const draggedCard = newItems.find(c => c.id === draggedId);

        if (draggedCard && !wasHere.has(draggedId)) {
            // 移動元レーンを特定
            const sourceLane = allLanes.find(l => l.id !== lane.id);
            const sourceLaneId = sourceLane?.id ?? '';

            // 更新ルールを適用
            const { card: updatedCard, warnings } = applyUpdateRules(draggedCard, lane.updateRules);

            if (warnings.length > 0) {
                onWarnings?.(warnings);
            }

            onCardMove?.({
                card: draggedCard,
                updatedCard,
                sourceLaneId,
                targetLaneId: lane.id,
                warnings,
            });
        }

        items = newItems;
    }
</script>

<div class="kanban-lane" data-lane-id={lane.id}>
    <div class="kanban-lane-header">
        {#if headerSnippet}
            {@render headerSnippet(lane)}
        {:else}
            <span class="kanban-lane-title">{lane.title}</span>
            <span class="kanban-lane-count">{cards.length}</span>
        {/if}
    </div>
    <div
        class="kanban-lane-body"
        use:dndzone={{ items, flipDurationMs: 150, dropTargetStyle: {} }}
        onconsider={handleConsider}
        onfinalize={handleFinalize}
    >
        {#each items as card (card.id)}
            <KanbanCard {card} {cardSnippet} />
        {/each}
    </div>
</div>

<style>
    .kanban-lane {
        display: flex;
        flex-direction: column;
        width: var(--kanban-lane-width, 280px);
        min-width: var(--kanban-lane-width, 280px);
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
        overflow-y: auto;
    }
</style>
