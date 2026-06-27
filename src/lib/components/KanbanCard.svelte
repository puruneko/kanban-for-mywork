<script lang="ts">
    import { getContext } from 'svelte';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import { DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import type { DndContext } from '../context/dndContext.svelte.js';
    import { BOARD_CONTEXT_KEY } from '../context/boardContext.js';
    import type { BoardContext } from '../context/boardContext.js';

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
    const boardCtx = getContext<BoardContext | undefined>(BOARD_CONTEXT_KEY);

    let cardEl: HTMLElement | null = $state(null);
    let hoverTimer: ReturnType<typeof setTimeout> | null = null;
    let tooltipBodyEl: HTMLDivElement | null = null;

    const description = $derived(
        typeof card.description === 'string' && card.description ? card.description : null
    );
    const tooltipDelay = $derived(boardCtx?.tooltipDelay ?? 400);

    const TOOLTIP_WIDTH = 260;
    const MARGIN = 8;

    // コンポーネント破棄時にtooltipを確実に除去する
    $effect(() => {
        return () => removeBodyTooltip();
    });

    function showBodyTooltip(): void {
        if (!cardEl || !description) return;
        const rect = cardEl.getBoundingClientRect();
        let x = rect.right + MARGIN;
        if (x + TOOLTIP_WIDTH > window.innerWidth - MARGIN) {
            x = rect.left - TOOLTIP_WIDTH - MARGIN;
        }
        x = Math.max(MARGIN, x);
        const estimatedHeight = 120;
        const y = Math.min(rect.top, window.innerHeight - estimatedHeight - MARGIN);

        // Shadow DOM内のCSS変数値をlight DOMへ引き継ぐ
        const cs = getComputedStyle(cardEl);
        const bg     = cs.getPropertyValue('--kanban-tooltip-bg').trim()     || '#1e293b';
        const color  = cs.getPropertyValue('--kanban-tooltip-color').trim()  || '#f1f5f9';
        const border = cs.getPropertyValue('--kanban-tooltip-border').trim() || '#334155';

        tooltipBodyEl = document.createElement('div');
        tooltipBodyEl.setAttribute('role', 'tooltip');
        tooltipBodyEl.textContent = description;
        Object.assign(tooltipBodyEl.style, {
            position:     'fixed',
            left:         `${x}px`,
            top:          `${y}px`,
            width:        `${TOOLTIP_WIDTH}px`,
            zIndex:       '99999',
            background:   bg,
            color:        color,
            border:       `1px solid ${border}`,
            borderRadius: '8px',
            padding:      '10px 12px',
            fontSize:     '0.82rem',
            lineHeight:   '1.5',
            boxShadow:    '0 8px 24px rgba(0,0,0,0.25)',
            wordBreak:    'break-word',
            whiteSpace:   'pre-wrap',
            pointerEvents:'none',
        });
        document.body.appendChild(tooltipBodyEl);
    }

    function removeBodyTooltip(): void {
        tooltipBodyEl?.remove();
        tooltipBodyEl = null;
    }

    function handlePointerDown(e: PointerEvent) {
        if (!cardEl) return;
        clearTooltipTimer();
        removeBodyTooltip();
        dnd.startDrag(card, sourceLaneId, groupId, cardEl, e);
    }

    function handleMouseEnter() {
        if (!description || !cardEl) return;
        hoverTimer = setTimeout(showBodyTooltip, tooltipDelay);
    }

    function handleMouseLeave() {
        clearTooltipTimer();
        removeBodyTooltip();
    }

    function clearTooltipTimer() {
        if (hoverTimer !== null) {
            clearTimeout(hoverTimer);
            hoverTimer = null;
        }
    }
</script>

<div
    class="kanban-card"
    data-card-id={card.id}
    bind:this={cardEl}
    onpointerdown={handlePointerDown}
    onmouseenter={handleMouseEnter}
    onmouseleave={handleMouseLeave}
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
