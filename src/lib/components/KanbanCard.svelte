<script lang="ts">
    import { getContext } from 'svelte';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import { DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import type { DndContext } from '../context/dndContext.svelte.js';

    type Props = {
        card: CardData;
        cardSnippet?: Snippet<[CardData]>;
        /** 内部用: このカードが属するレーンID */
        sourceLaneId: string;
        /** 内部用: このカードが属するグループID（グループモード時） */
        groupId?: string;
    };

    const { card, cardSnippet, sourceLaneId, groupId }: Props = $props();

    const dnd = getContext<DndContext>(DND_CONTEXT_KEY);

    let cardEl: HTMLElement | null = $state(null);

    function handlePointerDown(e: PointerEvent) {
        if (!cardEl) return;
        dnd.startDrag(card, sourceLaneId, groupId, cardEl, e);
    }
</script>

<div
    class="kanban-card"
    data-card-id={card.id}
    bind:this={cardEl}
    onpointerdown={handlePointerDown}
>
    {#if cardSnippet}
        {@render cardSnippet(card)}
    {:else}
        <div class="kanban-card-default">
            <span class="kanban-card-id">{card.id}</span>
            {#each Object.entries(card) as [key, value]}
                {#if key !== 'id' && typeof value === 'string'}
                    <div class="kanban-card-field">
                        <span class="kanban-card-key">{key}:</span>
                        <span class="kanban-card-value">{value}</span>
                    </div>
                {/if}
            {/each}
        </div>
    {/if}
</div>

<style>
    .kanban-card {
        background: var(--kanban-card-bg, #ffffff);
        border: 1px solid var(--kanban-card-border, #e2e8f0);
        border-radius: var(--kanban-card-radius, 6px);
        padding: var(--kanban-card-padding, 10px 12px);
        cursor: grab;
        user-select: none;
        touch-action: none;
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        transition: box-shadow 0.15s ease;
    }

    .kanban-card:active {
        cursor: grabbing;
    }

    .kanban-card-default {
        display: flex;
        flex-direction: column;
        gap: 4px;
    }

    .kanban-card-id {
        font-size: 0.7rem;
        color: var(--kanban-card-id-color, #94a3b8);
        font-family: monospace;
    }

    .kanban-card-field {
        display: flex;
        gap: 4px;
        font-size: 0.85rem;
    }

    .kanban-card-key {
        color: var(--kanban-card-key-color, #64748b);
        font-weight: 500;
    }

    .kanban-card-value {
        color: var(--kanban-card-value-color, #1e293b);
    }
</style>
