<script lang="ts">
    import KanbanBoard from '../src/lib/components/KanbanBoard.svelte';
    import type { CardData } from '../src/lib/models/card.js';
    import type { KanbanBoardConfig } from '../src/lib/models/board.js';
    import type { CardMoveEvent } from '../src/lib/models/events.js';
    import type { RuleWarning } from '../src/lib/models/updateRule.js';
    import { sampleCards, sampleLanes, sampleFieldDefinitions } from './sampleData.js';

    let cards = $state<CardData[]>(sampleCards);

    let config = $state<KanbanBoardConfig>({
        lanes: sampleLanes,
    });

    let warnings = $state<RuleWarning[]>([]);
    let warningTimeout: ReturnType<typeof setTimeout> | null = null;

    function handleCardMove(event: CardMoveEvent) {
        // 更新されたカードでcardsを置き換え
        cards = cards.map(c => c.id === event.card.id ? event.updatedCard : c);

        if (event.warnings.length > 0) {
            warnings = event.warnings;
            if (warningTimeout) clearTimeout(warningTimeout);
            warningTimeout = setTimeout(() => { warnings = []; }, 5000);
        }
    }

    function handleWarnings(w: RuleWarning[]) {
        warnings = w;
        if (warningTimeout) clearTimeout(warningTimeout);
        warningTimeout = setTimeout(() => { warnings = []; }, 5000);
    }
</script>

<div class="demo-app">
    <header class="demo-header">
        <h1>kanban-for-mywork デモ</h1>
        <p>カードをドラッグ&ドロップでレーン間を移動できます。レーン定義⚙からフィルタ条件と更新ルールを確認・編集できます。</p>
    </header>

    {#if warnings.length > 0}
        <div class="warning-bar">
            {#each warnings as w}
                <div class="warning-item">⚠ {w.message}</div>
            {/each}
        </div>
    {/if}

    <div class="demo-board">
        <KanbanBoard
            {cards}
            {config}
            fieldDefinitions={sampleFieldDefinitions}
            onCardMove={handleCardMove}
            onWarnings={handleWarnings}
        >
            {#snippet cardSnippet(card)}
                <div class="demo-card">
                    <div class="demo-card-title">{String(card.title ?? '')}</div>
                    <div class="demo-card-meta">
                        <span class="priority priority-{String(card.優先度 ?? '低')}">{String(card.優先度 ?? '')}</span>
                        <span class="assignee">{String(card.アサイン ?? '')}</span>
                    </div>
                    <div class="demo-card-stats">
                        <span class="try-count">試行: {String(card.試行回数 ?? 0)}</span>
                    </div>
                    {#if Array.isArray(card.tags) && card.tags.length > 0}
                        <div class="demo-card-tags">
                            {#each card.tags as tag}
                                <span class="tag">#{String(tag)}</span>
                            {/each}
                        </div>
                    {/if}
                </div>
            {/snippet}
        </KanbanBoard>
    </div>

    <footer class="demo-footer">
        <div class="card-count">カード合計: {cards.length}件</div>
    </footer>
</div>

<style>
    :global(body) {
        margin: 0;
        font-family: system-ui, sans-serif;
        background: #f0f4f8;
    }

    .demo-app {
        display: flex;
        flex-direction: column;
        height: 100vh;
        overflow: hidden;
    }

    .demo-header {
        padding: 12px 20px 8px;
        background: #1e293b;
        color: white;
    }

    .demo-header h1 {
        margin: 0 0 4px;
        font-size: 1.2rem;
    }

    .demo-header p {
        margin: 0;
        font-size: 0.82rem;
        color: #94a3b8;
    }

    .warning-bar {
        background: #fef3c7;
        border-bottom: 1px solid #fbbf24;
        padding: 6px 20px;
    }

    .warning-item {
        font-size: 0.82rem;
        color: #92400e;
    }

    .demo-board {
        flex: 1;
        overflow: hidden;
    }

    .demo-footer {
        padding: 6px 20px;
        background: #1e293b;
        color: #94a3b8;
        font-size: 0.78rem;
    }

    /* カードスタイル */
    .demo-card {
        display: flex;
        flex-direction: column;
        gap: 5px;
    }

    .demo-card-title {
        font-weight: 600;
        font-size: 0.88rem;
        color: #1e293b;
    }

    .demo-card-meta {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .priority {
        font-size: 0.7rem;
        font-weight: 600;
        border-radius: 4px;
        padding: 1px 6px;
    }

    .priority-高 { background: #fee2e2; color: #b91c1c; }
    .priority-中 { background: #fef3c7; color: #b45309; }
    .priority-低 { background: #f1f5f9; color: #64748b; }

    .assignee {
        font-size: 0.75rem;
        color: #64748b;
    }

    .demo-card-stats {
        display: flex;
        gap: 8px;
    }

    .try-count {
        font-size: 0.72rem;
        color: #94a3b8;
    }

    .demo-card-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
    }

    .tag {
        font-size: 0.68rem;
        background: #dbeafe;
        color: #1d4ed8;
        border-radius: 4px;
        padding: 1px 5px;
    }
</style>
