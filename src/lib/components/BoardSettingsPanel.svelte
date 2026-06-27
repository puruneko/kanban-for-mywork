<script lang="ts">
    import type { KanbanBoardConfig } from '../models/board.js';

    type Props = {
        config: KanbanBoardConfig;
        onChange?: (config: KanbanBoardConfig) => void;
        onOpenLaneSettings?: () => void;
    };

    const { config, onChange, onOpenLaneSettings }: Props = $props();

    let open = $state(false);
    let allowCrossGroupMove = $state(false);
    let cardTitleMultiline = $state(false);
    let sectionDepth = $state(2);
    let scrollMode = $state<'unified' | 'individual'>('unified');
    let laneLayout = $state<'fit' | 'group-scroll'>('fit');
    let theme = $state<'light' | 'dark'>('dark');
    let tooltipDelay = $state(400);

    const isGroupMode = $derived(!!config.groupBy);
    const isSectionGroupMode = $derived(isGroupMode && config.groupBy === 'section');

    $effect(() => {
        allowCrossGroupMove = config.allowCrossGroupMove ?? false;
        cardTitleMultiline = config.cardTitleMultiline ?? false;
        sectionDepth = config.sectionDepth ?? 2;
        scrollMode = config.scrollMode ?? 'unified';
        laneLayout = config.laneLayout ?? 'fit';
        theme = config.theme ?? 'dark';
        tooltipDelay = config.tooltipDelay ?? 400;
    });

    function handleAllowCrossGroupMove() {
        allowCrossGroupMove = !allowCrossGroupMove;
        onChange?.({ ...config, allowCrossGroupMove });
    }

    function handleCardTitleMultiline() {
        cardTitleMultiline = !cardTitleMultiline;
        onChange?.({ ...config, cardTitleMultiline });
    }

    function handleSectionDepth(delta: number) {
        const next = Math.max(1, sectionDepth + delta);
        sectionDepth = next;
        onChange?.({ ...config, sectionDepth: next });
    }

    function handleScrollMode() {
        scrollMode = scrollMode === 'unified' ? 'individual' : 'unified';
        onChange?.({ ...config, scrollMode });
    }

    function handleLaneLayout() {
        laneLayout = laneLayout === 'fit' ? 'group-scroll' : 'fit';
        onChange?.({ ...config, laneLayout });
    }

    function handleTheme() {
        theme = theme === 'dark' ? 'light' : 'dark';
        onChange?.({ ...config, theme });
    }

    function handleTooltipDelay(delta: number) {
        const next = Math.max(100, tooltipDelay + delta);
        tooltipDelay = next;
        onChange?.({ ...config, tooltipDelay: next });
    }
</script>

<div class="board-settings">
    <button class="settings-toggle" onclick={() => (open = !open)} title="ボード設定">
        ⚙
        {#if allowCrossGroupMove}
            <span class="active-badge">移動可</span>
        {/if}
    </button>

    {#if open}
        <div class="settings-panel">
            <div class="settings-row">
                <span class="settings-label">テーマ</span>
                <button
                    class="toggle-btn"
                    class:on={theme === 'light'}
                    onclick={handleTheme}
                    role="switch"
                    aria-checked={theme === 'light'}
                >
                    {theme === 'dark' ? 'ダーク' : 'ライト'}
                </button>
            </div>
            <div class="settings-row">
                <span class="settings-label">レーン設定</span>
                <button
                    class="lane-settings-btn"
                    onclick={() => { open = false; onOpenLaneSettings?.(); }}
                >
                    設定…
                </button>
            </div>
            <hr class="settings-divider" />
            <div class="settings-row">
                <span class="settings-label">タイトル表示</span>
                <button
                    class="toggle-btn"
                    class:on={cardTitleMultiline}
                    onclick={handleCardTitleMultiline}
                    role="switch"
                    aria-checked={cardTitleMultiline}
                >
                    {cardTitleMultiline ? '複数行' : '1行'}
                </button>
            </div>
            <div class="settings-row">
                <span class="settings-label">ホバー遅延</span>
                <div class="depth-control">
                    <button class="depth-btn" onclick={() => handleTooltipDelay(-100)} disabled={tooltipDelay <= 100}>−</button>
                    <span class="depth-value">{tooltipDelay}ms</span>
                    <button class="depth-btn" onclick={() => handleTooltipDelay(100)}>+</button>
                </div>
            </div>
            <hr class="settings-divider" />
            <p class="settings-section-label">グルーピング設定</p>
            <div class="settings-row" class:settings-row--disabled={!isSectionGroupMode}>
                <span class="settings-label">セクション表示階層</span>
                <div class="depth-control">
                    <button class="depth-btn" onclick={() => handleSectionDepth(-1)} disabled={sectionDepth <= 1 || !isSectionGroupMode}>−</button>
                    <span class="depth-value">{sectionDepth}</span>
                    <button class="depth-btn" onclick={() => handleSectionDepth(1)} disabled={!isSectionGroupMode}>+</button>
                </div>
            </div>
            <div class="settings-row" class:settings-row--disabled={!isGroupMode}>
                <span class="settings-label">横スクロール</span>
                <button
                    class="toggle-btn"
                    class:on={scrollMode === 'unified'}
                    onclick={handleScrollMode}
                    role="switch"
                    aria-checked={scrollMode === 'unified'}
                    disabled={!isGroupMode}
                >
                    {scrollMode === 'unified' ? '全体' : '個別'}
                </button>
            </div>
            <div class="settings-row" class:settings-row--disabled={!isGroupMode}>
                <span class="settings-label">レーン高さ</span>
                <button
                    class="toggle-btn"
                    class:on={laneLayout === 'group-scroll'}
                    onclick={handleLaneLayout}
                    role="switch"
                    aria-checked={laneLayout === 'group-scroll'}
                    disabled={!isGroupMode}
                >
                    {laneLayout === 'fit' ? 'フィット' : 'スクロール'}
                </button>
            </div>
            <div class="settings-row" class:settings-row--disabled={!isGroupMode}>
                <span class="settings-label">グループ間カード移動</span>
                <button
                    class="toggle-btn"
                    class:on={allowCrossGroupMove}
                    onclick={handleAllowCrossGroupMove}
                    role="switch"
                    aria-checked={allowCrossGroupMove}
                    disabled={!isGroupMode}
                >
                    {allowCrossGroupMove ? '許可' : '禁止'}
                </button>
            </div>
        </div>
    {/if}
</div>

<style>
    .board-settings {
        position: relative;
    }

    .settings-toggle {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 5px 8px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 6px;
        background: var(--kanban-btn-bg, #f8fafc);
        color: var(--kanban-btn-color, #64748b);
        font-size: 0.85rem;
        cursor: pointer;
        line-height: 1;
    }

    .settings-toggle:hover {
        background: var(--kanban-btn-hover-bg, #f1f5f9);
    }

    .active-badge {
        font-size: 0.68rem;
        background: #fef3c7;
        color: #b45309;
        border-radius: 4px;
        padding: 1px 5px;
        font-weight: 600;
    }

    .settings-panel {
        position: absolute;
        top: calc(100% + 4px);
        right: 0;
        z-index: 100;
        background: var(--kanban-surface, #ffffff);
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 8px;
        box-shadow: 0 4px 16px rgba(0, 0, 0, 0.25);
        padding: 12px 14px;
        min-width: 240px;
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .settings-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
    }

    .settings-label {
        font-size: 0.82rem;
        font-weight: 600;
        color: var(--kanban-text-primary, #334155);
    }

    .toggle-btn {
        padding: 3px 14px;
        border-radius: 12px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        background: var(--kanban-btn-bg, #f1f5f9);
        color: var(--kanban-text-secondary, #64748b);
        transition: background 0.15s, color 0.15s;
        white-space: nowrap;
    }

    .toggle-btn.on {
        background: var(--kanban-accent, #3b82f6);
        color: #ffffff;
        border-color: var(--kanban-accent, #3b82f6);
    }

    .settings-divider {
        border: none;
        border-top: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        margin: 4px 0;
    }

    .lane-settings-btn {
        padding: 3px 12px;
        border-radius: 6px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        font-size: 0.75rem;
        font-weight: 600;
        cursor: pointer;
        background: var(--kanban-btn-bg, #f1f5f9);
        color: var(--kanban-text-secondary, #64748b);
        white-space: nowrap;
        transition: background 0.15s;
    }

    .lane-settings-btn:hover {
        background: var(--kanban-btn-hover-bg, #e2e8f0);
        color: var(--kanban-text-primary, #334155);
    }

    .settings-section-label {
        margin: 2px 0 0;
        font-size: 0.7rem;
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.06em;
        color: var(--kanban-text-muted, #94a3b8);
    }

    .settings-row--disabled {
        opacity: 0.4;
        pointer-events: none;
    }

    .settings-hint {
        margin: 0;
        font-size: 0.7rem;
        color: var(--kanban-text-muted, #94a3b8);
    }

    .depth-control {
        display: flex;
        align-items: center;
        gap: 6px;
    }

    .depth-btn {
        width: 24px;
        height: 24px;
        border-radius: 6px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        background: var(--kanban-btn-bg, #f1f5f9);
        color: var(--kanban-text-primary, #334155);
        font-size: 0.9rem;
        font-weight: 700;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 1;
        padding: 0;
    }

    .depth-btn:disabled {
        opacity: 0.4;
        cursor: default;
    }

    .depth-btn:not(:disabled):hover {
        background: var(--kanban-btn-hover-bg, #e2e8f0);
    }

    .depth-value {
        min-width: 44px;
        text-align: center;
        font-size: 0.82rem;
        font-weight: 700;
        color: var(--kanban-text-primary, #334155);
    }
</style>
