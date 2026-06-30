<script lang="ts">
    import KanbanBoard from '../src/lib/components/KanbanBoard.svelte';
    import type { CardData } from '../src/lib/models/card.js';
    import type { KanbanBoardConfig } from '../src/lib/models/board.js';
    import type { CardMoveEvent, ConfigChangeEvent } from '../src/lib/models/events.js';
    import type { RuleWarning } from '../src/lib/models/updateRule.js';
    import { sampleCards, sampleLanes, sampleGroups, sampleFieldDefinitions } from './sampleData.js';

    let cards = $state<CardData[]>(sampleCards);

    let config = $state<KanbanBoardConfig>({
        lanes: sampleLanes,
        groups: sampleGroups,
    });

    let warnings = $state<RuleWarning[]>([]);
    let warningTimeout: ReturnType<typeof setTimeout> | null = null;

    function handleCardMove(event: CardMoveEvent) {
        cards = cards.map(c => c.id === event.card.id ? event.updatedCard : c);

        if (event.warnings.length > 0) {
            warnings = event.warnings;
            if (warningTimeout) clearTimeout(warningTimeout);
            warningTimeout = setTimeout(() => { warnings = []; }, 5000);
        }
    }

    function handleConfigChange(event: ConfigChangeEvent) {
        config = event.config;
    }

    function handleWarnings(w: RuleWarning[]) {
        warnings = w;
        if (warningTimeout) clearTimeout(warningTimeout);
        warningTimeout = setTimeout(() => { warnings = []; }, 5000);
    }

    const parentIds = $derived(new Set(cards.filter(c => c.parentId).map(c => c.parentId!)));
    const visibleCount = $derived(
        config.cardGroupDisplay
            ? cards.filter(c => !(c.parentId && parentIds.has(c.parentId))).length
            : cards.length
    );
</script>

<div class="demo-app">
    <header class="demo-header">
        <h1>kanban-for-mywork デモ</h1>
        <p>issue-0017 / 0018 動作確認用。カードは DnD で移動できます。⚙ 設定でグルーピングや各機能を切り替えてください。</p>
    </header>

    <div class="demo-guide">
        <div class="guide-section">
            <span class="guide-label">0017 階層グルーピング</span>
            <span class="guide-desc">⚙ → グループ: <strong>階層</strong> を選択 → 「見出しレベル」1（PJA/PJB）→ 2（企画/開発/…）→ 「ユニット表示」ON/OFF で確認</span>
        </div>
        <div class="guide-section">
            <span class="guide-label">0018 カードグループ</span>
            <span class="guide-desc">⚙ → <strong>カードグループ表示 ON</strong> → ▸ ボタン付きカード（req-001 / des-001 / qa-001）を展開 → req-001-a をさらに展開して 3 段ネストを確認</span>
        </div>
    </div>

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
            onConfigChange={handleConfigChange}
            onWarnings={handleWarnings}
        />
    </div>

    <footer class="demo-footer">
        <span>
            カード: {cards.length} 件
            {#if config.cardGroupDisplay}
                （レーン表示: {visibleCount} 件 / 子カード非表示中）
            {/if}
        </span>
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
        padding: 10px 20px 6px;
        background: #1e293b;
        color: white;
        flex-shrink: 0;
    }

    .demo-header h1 {
        margin: 0 0 2px;
        font-size: 1.1rem;
    }

    .demo-header p {
        margin: 0;
        font-size: 0.8rem;
        color: #94a3b8;
    }

    .demo-guide {
        display: flex;
        gap: 16px;
        padding: 6px 20px;
        background: #0f172a;
        flex-shrink: 0;
        flex-wrap: wrap;
    }

    .guide-section {
        display: flex;
        align-items: baseline;
        gap: 8px;
        font-size: 0.77rem;
    }

    .guide-label {
        background: #334155;
        color: #e2e8f0;
        border-radius: 4px;
        padding: 1px 7px;
        white-space: nowrap;
        font-weight: 600;
        flex-shrink: 0;
    }

    .guide-desc {
        color: #94a3b8;
        line-height: 1.4;
    }

    .guide-desc strong {
        color: #60a5fa;
    }

    .warning-bar {
        background: #fef3c7;
        border-bottom: 1px solid #fbbf24;
        padding: 6px 20px;
        flex-shrink: 0;
    }

    .warning-item {
        font-size: 0.82rem;
        color: #92400e;
    }

    .demo-board {
        flex: 1;
        overflow: hidden;
        min-height: 0;
    }

    .demo-footer {
        padding: 5px 20px;
        background: #1e293b;
        color: #94a3b8;
        font-size: 0.76rem;
        flex-shrink: 0;
    }
</style>
