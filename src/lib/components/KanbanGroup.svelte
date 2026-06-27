<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { LaneDefinition } from '../models/lane.js';
    import KanbanLane from './KanbanLane.svelte';

    type Props = {
        groupId: string;
        groupLabel: string;
        lanes: LaneDefinition[];
        cardMap: Map<string, CardData[]>;
        cardSnippet?: Snippet<[CardData]>;
        laneLayout?: 'fit' | 'group-scroll';
        scrollMode?: 'unified' | 'individual';
    };

    const { groupId, groupLabel, lanes, cardMap, cardSnippet, laneLayout = 'fit', scrollMode = 'unified' }: Props = $props();

    let collapsed = $state(false);
    let groupLanesEl: HTMLElement | null = $state(null);

    /**
     * ヘッダーセルに適用する実測幅。
     * ResizeObserver でレーン要素の border-box 幅を計測し、
     * ヘッダーセルにインラインスタイルで適用することでビュー変更・
     * リサイズ時のずれをゼロにする。
     */
    let syncedWidths = $state<number[]>([]);

    const totalCount = $derived(
        [...cardMap.values()].reduce((sum, cards) => sum + cards.length, 0)
    );

    $effect(() => {
        const _laneCount = lanes.length;

        if (!groupLanesEl || collapsed) {
            syncedWidths = [];
            return;
        }

        const measure = () => {
            if (!groupLanesEl) return;
            const laneEls = Array.from(
                groupLanesEl.querySelectorAll<HTMLElement>(':scope > [data-lane-id]')
            );
            if (laneEls.length === 0) return;
            const next = laneEls.map(el => el.getBoundingClientRect().width);
            if (
                next.length !== syncedWidths.length ||
                next.some((w, i) => w !== syncedWidths[i])
            ) {
                syncedWidths = next;
            }
        };

        const obs = new ResizeObserver(measure);
        obs.observe(groupLanesEl);
        Array.from(groupLanesEl.querySelectorAll<HTMLElement>(':scope > [data-lane-id]'))
            .forEach(el => obs.observe(el));
        measure();

        return () => obs.disconnect();
    });

    // group-scroll モード: 同一グループ内の全レーン body の縦スクロール位置を同期する
    $effect(() => {
        if (!groupLanesEl || laneLayout !== 'group-scroll') return;

        let syncing = false;
        const handleScroll = (e: Event) => {
            if (syncing) return;
            const target = e.target as HTMLElement;
            if (!target.classList.contains('kanban-lane-body')) return;
            syncing = true;
            const scrollTop = target.scrollTop;
            Array.from(groupLanesEl!.querySelectorAll<HTMLElement>('.kanban-lane-body'))
                .filter(el => el !== target)
                .forEach(el => { el.scrollTop = scrollTop; });
            syncing = false;
        };

        // capture フェーズで受け取ることで子要素のスクロールイベントを捕捉する
        groupLanesEl.addEventListener('scroll', handleScroll, true);
        return () => groupLanesEl!.removeEventListener('scroll', handleScroll, true);
    });
</script>

<div
    class="kanban-group"
    data-group-id={groupId}
    class:collapsed
    class:lane-group-scroll={laneLayout === 'group-scroll'}
>
    {#if scrollMode === 'unified'}
        <!-- 方針 C: グループヘッダーとレーンタイトルバーを top: 0 の単一 sticky ブロックへ統合する -->
        <div class="kanban-group-sticky-header">
            <button
                class="kanban-group-header"
                onclick={() => (collapsed = !collapsed)}
                aria-expanded={!collapsed}
            >
                <span class="kanban-group-chevron">{collapsed ? '▶' : '▼'}</span>
                <span class="kanban-group-name">{groupLabel}</span>
                <span class="kanban-group-count">{totalCount}件</span>
                {#if collapsed}
                    <span class="kanban-group-collapsed-hint">（折り畳み中）</span>
                {/if}
            </button>

            {#if !collapsed}
                <div class="kanban-lane-headers-bar">
                    {#each lanes as lane, i (lane.id)}
                        <div
                            class="kanban-lane-header-cell"
                            data-header-lane-id={lane.id}
                            style:width={syncedWidths[i] != null ? `${syncedWidths[i]}px` : null}
                            style:min-width={syncedWidths[i] != null ? `${syncedWidths[i]}px` : null}
                        >
                            <span class="kanban-lane-title">{lane.title}</span>
                            <span class="kanban-lane-count">{cardMap.get(lane.id)?.length ?? 0}</span>
                        </div>
                    {/each}
                </div>
            {/if}
        </div>

        {#if !collapsed}
            <div class="kanban-group-body">
                <div class="kanban-group-lanes" bind:this={groupLanesEl}>
                    {#each lanes as lane (lane.id)}
                        <KanbanLane
                            {lane}
                            cards={cardMap.get(lane.id) ?? []}
                            {groupId}
                            {cardSnippet}
                            showHeader={false}
                        />
                    {/each}
                </div>
            </div>
        {/if}
    {:else}
        <!-- 個別スクロールモード: グループヘッダーのみ sticky、レーンタイトルバーは body 内で横スクロールと連動 -->
        <button
            class="kanban-group-header"
            onclick={() => (collapsed = !collapsed)}
            aria-expanded={!collapsed}
        >
            <span class="kanban-group-chevron">{collapsed ? '▶' : '▼'}</span>
            <span class="kanban-group-name">{groupLabel}</span>
            <span class="kanban-group-count">{totalCount}件</span>
            {#if collapsed}
                <span class="kanban-group-collapsed-hint">（折り畳み中）</span>
            {/if}
        </button>

        {#if !collapsed}
            <div class="kanban-group-body">
                <div class="kanban-lane-headers-bar">
                    {#each lanes as lane, i (lane.id)}
                        <div
                            class="kanban-lane-header-cell"
                            data-header-lane-id={lane.id}
                            style:width={syncedWidths[i] != null ? `${syncedWidths[i]}px` : null}
                            style:min-width={syncedWidths[i] != null ? `${syncedWidths[i]}px` : null}
                        >
                            <span class="kanban-lane-title">{lane.title}</span>
                            <span class="kanban-lane-count">{cardMap.get(lane.id)?.length ?? 0}</span>
                        </div>
                    {/each}
                </div>

                <div class="kanban-group-lanes" bind:this={groupLanesEl}>
                    {#each lanes as lane (lane.id)}
                        <KanbanLane
                            {lane}
                            cards={cardMap.get(lane.id) ?? []}
                            {groupId}
                            {cardSnippet}
                            showHeader={false}
                        />
                    {/each}
                </div>
            </div>
        {/if}
    {/if}
</div>

<style>
    .kanban-group {
        display: flex;
        flex-direction: column;
        margin: 0;
    }

    /* 方針 C: グループヘッダーとレーンタイトルバーを包む単一 sticky コンテナ（統合スクロールモード用） */
    .kanban-group-sticky-header {
        position: sticky;
        top: 0;
        z-index: 5;
        /* 方針 B: 外部スタイルからの隔離 */
        box-sizing: border-box;
        margin: 0;
        padding: 0;
        line-height: normal;
    }

    /* グループヘッダー（sticky コンテナ内では static、個別モードでは sticky） */
    .kanban-group-header {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 10px 16px;
        background: var(--kanban-group-header-bg, #e8edf3);
        border: none;
        border-top: 3px solid var(--kanban-group-accent, #3b82f6);
        cursor: pointer;
        text-align: left;
        transition: background 0.15s;
        /* 方針B: 外部スタイルからの高さ隔離 */
        box-sizing: border-box;
        line-height: normal;
        margin: 0;
    }

    /* 個別スクロールモードでは button 自体が sticky になる */
    .kanban-group > .kanban-group-header {
        position: sticky;
        top: 0;
        z-index: 5;
    }

    .kanban-group-header:hover {
        background: var(--kanban-group-header-hover-bg, #dce3ec);
    }

    .kanban-group.collapsed > .kanban-group-header,
    .kanban-group.collapsed .kanban-group-sticky-header .kanban-group-header {
        border-bottom: 1px solid var(--kanban-group-border, #cbd5e1);
    }

    .kanban-group-chevron {
        font-size: 0.65rem;
        color: var(--kanban-group-accent, #3b82f6);
        flex-shrink: 0;
        width: 12px;
    }

    .kanban-group-name {
        font-size: 1.0rem;
        font-weight: 700;
        color: var(--kanban-group-label-color, #1e293b);
        letter-spacing: 0.02em;
    }

    .kanban-group-count {
        font-size: 0.75rem;
        background: var(--kanban-group-count-bg, #cbd5e1);
        color: var(--kanban-group-count-color, #475569);
        border-radius: 10px;
        padding: 1px 8px;
        font-weight: 600;
    }

    .kanban-group-collapsed-hint {
        font-size: 0.72rem;
        color: #94a3b8;
        margin-left: 4px;
    }

    /* 個別スクロールモードではこのコンテナが横スクロール領域になる。
     * 統合スクロールモードでは KanbanBoard が :global で overflow-x: visible に上書きする。 */
    .kanban-group-body {
        overflow-x: auto;
        border-bottom: 1px solid var(--kanban-group-border, #e2e8f0);
        margin: 0;
    }

    .kanban-group:last-child .kanban-group-body {
        border-bottom: none;
    }

    .kanban-lane-headers-bar {
        display: flex;
        gap: var(--kanban-lane-gap, 12px);
        padding: 6px var(--kanban-lanes-padding, 16px);
        background: var(--kanban-group-header-bg, #e8edf3);
        border-bottom: 2px solid var(--kanban-group-border, #e2e8f0);
        /* 方針B: 外部スタイルからの高さ隔離 */
        box-sizing: border-box;
        line-height: normal;
        margin: 0;
    }

    .kanban-lane-header-cell {
        box-sizing: border-box;
        width: var(--kanban-lane-width, 280px);
        min-width: var(--kanban-lane-width, 280px);
        flex-shrink: 0;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 6px 14px;
        background: var(--kanban-lane-header-bg, #f1f5f9);
        border: 1px solid var(--kanban-lane-border, #e2e8f0);
        border-radius: 6px;
    }

    .kanban-lane-title {
        font-size: 0.9rem;
        font-weight: 600;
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

    .kanban-group-lanes {
        display: flex;
        gap: var(--kanban-lane-gap, 12px);
        /* stretch: グループ内の全レーンを最大高さに揃える */
        align-items: stretch;
        padding: 10px var(--kanban-lanes-padding, 16px) 14px;
        margin: 0;
    }

    /* ── group-scroll モード ──────────────────────────────────────────
     * 各レーン body に最大高さを設定し、グループ単位で縦スクロールさせる。
     * JS のスクロール同期と組み合わせて全レーンを一体としてスクロール。 */
    .lane-group-scroll .kanban-group-lanes {
        align-items: flex-start;
    }

    .lane-group-scroll :global(.kanban-lane-body) {
        max-height: var(--kanban-group-lanes-height, 400px);
        overflow-y: auto;
    }
</style>
