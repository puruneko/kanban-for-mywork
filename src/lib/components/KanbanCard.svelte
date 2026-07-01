<script lang="ts">
    import { getContext } from 'svelte';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import { DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import type { DndContext } from '../context/dndContext.svelte.js';
    import { BOARD_CONTEXT_KEY } from '../context/boardContext.js';
    import type { BoardContext } from '../context/boardContext.js';
    import CardAffiliation from './CardAffiliation.svelte';

    type Props = {
        card: CardData;
        cardSnippet?: Snippet<[CardData]>;
        /** 内部用: このカードが属するレーンID */
        sourceLaneId: string;
        /** 内部用: このカードが属するグループID（グループモード時） */
        groupId?: string;
        /** このカードの直接の子カード（カードグループ表示用）。 */
        childCards?: CardData[];
        /** コンパクト表示（カードグループ内子カード用）。id・タイトル・ステータスのみ。 */
        compact?: boolean;
        /** 展開で生成されたカード（点線枠・フォーカス強調対象）。 */
        generated?: boolean;
    };

    const { card, cardSnippet, sourceLaneId, groupId, childCards = [], compact = false, generated = false }: Props = $props();

    const dnd = getContext<DndContext>(DND_CONTEXT_KEY);
    const boardCtx = getContext<BoardContext | undefined>(BOARD_CONTEXT_KEY);

    let cardEl: HTMLElement | null = $state(null);
    let hoverTimer: ReturnType<typeof setTimeout> | null = null;
    let tooltipBodyEl: HTMLDivElement | null = null;

    const description = $derived(
        typeof card.description === 'string' && card.description ? card.description : null
    );
    const tooltipDelay = $derived(boardCtx?.tooltipDelay ?? 400);
    const affiliationLabels = $derived(boardCtx?.affiliationFor(card) ?? []);
    const isExpanded = $derived(boardCtx?.expandedIds.has(card.id) ?? false);
    const showExpandBtn = $derived((boardCtx?.cardGroupDisplay ?? false) && childCards.length > 0);
    const isFocused = $derived(generated && boardCtx?.focusedCardId === card.id);
    const compactStatus = $derived(typeof card.status === 'string' ? card.status : '');

    const TOOLTIP_WIDTH = 260;
    const MARGIN = 8;

    // 生成カードのフォーカス強調とスクロール（0018-12）
    $effect(() => {
        if (!generated || !isFocused || !cardEl) return;
        cardEl.focus();
        cardEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });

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
        if (compact) return; // コンパクト表示はDnD不可
        if (!cardEl) return;
        e.preventDefault();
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

    function formatFieldValue(v: unknown): string {
        if (typeof v === 'string') return v;
        if (Array.isArray(v)) return v.map(String).join(', ');
        return String(v);
    }
</script>

{#if compact}
    <!-- コンパクト表示（カードグループ内子カード） -->
    <div
        class="kanban-card kanban-card--compact"
        class:kanban-card--generated={generated}
        class:kanban-card--focused={isFocused}
        class:kanban-card--expanded={isExpanded}
        data-card-id={card.id}
        bind:this={cardEl}
        tabindex={generated ? -1 : undefined}
        onblur={generated ? () => boardCtx?.setFocusedCard(undefined) : undefined}
        onmouseenter={handleMouseEnter}
        onmouseleave={handleMouseLeave}
    >
        <div class="kanban-card-title-row">
            {#if showExpandBtn}
                <button
                    class="kanban-card-expand"
                    onpointerdown={(e) => e.stopPropagation()}
                    onclick={(e) => { e.stopPropagation(); boardCtx?.toggleExpand(card.id); }}
                    aria-label={isExpanded ? '集約' : '展開'}
                >
                    {isExpanded ? '▾' : '▸'}
                </button>
            {:else}
                <span class="kanban-card-expand-placeholder"></span>
            {/if}
            {#if compactStatus}
                <span class="kanban-status-tag">{compactStatus}</span>
            {/if}
            <span class="kanban-card-title" class:kanban-card-title--expanded={isExpanded}>
                {typeof card.title === 'string' ? card.title : card.id}
            </span>
        </div>
    </div>
{:else}
    <!-- 通常表示 -->
    <div
        class="kanban-card"
        class:kanban-card--expanded={isExpanded}
        data-card-id={card.id}
        bind:this={cardEl}
        onpointerdown={handlePointerDown}
        onmouseenter={handleMouseEnter}
        onmouseleave={handleMouseLeave}
        onclick={isExpanded ? () => { boardCtx?.setFocusedCard(card.id); boardCtx?.focusCardGroup(card.id); } : undefined}
    >
        <CardAffiliation labels={affiliationLabels} />

        {#if cardSnippet}
            {@render cardSnippet(card)}
        {:else}
            <div class="kanban-card-default">
                {#if typeof card.title === 'string'}
                    <div class="kanban-card-title-row">
                        <span class="kanban-card-title">{card.title}</span>
                        {#if showExpandBtn}
                            <button
                                class="kanban-card-expand"
                                onpointerdown={(e) => e.stopPropagation()}
                                onclick={(e) => { e.stopPropagation(); boardCtx?.toggleExpand(card.id); }}
                                aria-label={isExpanded ? '集約' : '展開'}
                            >
                                {isExpanded ? '▾' : '▸'}
                            </button>
                        {/if}
                    </div>
                {:else if showExpandBtn}
                    <button
                        class="kanban-card-expand kanban-card-expand--standalone"
                        onpointerdown={(e) => e.stopPropagation()}
                        onclick={(e) => { e.stopPropagation(); boardCtx?.toggleExpand(card.id); }}
                        aria-label={isExpanded ? '集約' : '展開'}
                    >
                        {isExpanded ? '▾' : '▸'}
                    </button>
                {/if}
                {#each boardCtx?.visibleCardFields ?? [] as key}
                    {#if key !== 'title' && card[key] !== undefined && card[key] !== null}
                        <div class="kanban-card-field">
                            <span class="kanban-card-key">{boardCtx?.fieldLabels.get(key) ?? key}:</span>
                            <span class="kanban-card-value">{formatFieldValue(card[key])}</span>
                        </div>
                    {/if}
                {/each}
            </div>
        {/if}
    </div>
{/if}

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
        position: relative;
    }

    .kanban-card:active {
        cursor: grabbing;
    }

    /* 生成カード（展開で生成）: 点線・2倍太・間隔広め（0018-11） */
    .kanban-card--generated {
        border-style: dashed;
        border-width: 2px;
        cursor: default;
    }

    /* フォーカス強調: 3倍太（0018-12） */
    .kanban-card--focused {
        outline: 3px solid var(--kanban-accent, #3b82f6);
        outline-offset: 1px;
    }

    .kanban-card--compact {
        padding: 4px 8px;
        cursor: default;
        user-select: none;
        touch-action: none;
        box-shadow: none;
    }

    .kanban-card--compact:active {
        cursor: default;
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

    .kanban-card--expanded .kanban-card-title {
        text-decoration: underline;
    }

    .kanban-card-title--expanded {
        text-decoration: underline;
    }

    .kanban-card-title-row {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .kanban-card-title {
        flex: 1;
        min-width: 0;
        font-size: 0.85rem;
        color: var(--kanban-card-value-color, #1e293b);
        font-weight: 500;
    }

    .kanban-card-expand {
        flex-shrink: 0;
        background: none;
        border: none;
        color: var(--kanban-accent, #3b82f6);
        cursor: pointer;
        padding: 0 2px;
        align-self: center;
        height: 0.8em;
        min-height: 16px;
        font-size: 0.8em;
        line-height: 1;
        display: flex;
        align-items: center;
        justify-content: center;
    }

    .kanban-card-expand--standalone {
        display: block;
        margin-left: auto;
        height: auto;
        min-height: auto;
    }

    .kanban-card-expand-placeholder {
        display: inline-block;
        width: 14px;
        flex-shrink: 0;
    }

    .kanban-status-tag {
        border-radius: 10px;
        padding: 1px 8px;
        font-size: 0.7rem;
        background: var(--kanban-group-count-bg, #e2e8f0);
        color: var(--kanban-group-count-color, #475569);
        white-space: nowrap;
        flex-shrink: 0;
    }

</style>
