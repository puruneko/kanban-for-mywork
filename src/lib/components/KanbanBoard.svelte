<script lang="ts">
    import { setContext } from 'svelte';
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { KanbanBoardConfig } from '../models/board.js';
    import type { LaneDefinition } from '../models/lane.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';
    import type { CardMoveEvent, ConfigChangeEvent, FilterChangeEvent } from '../models/events.js';
    import type { FilterGroup } from '../models/filter.js';
    import type { RuleWarning } from '../models/updateRule.js';
    import { distributeCards, distributeCardsByGroup, distributeCardsByHierarchy, buildGroupTree, UNGROUPED_ID, HIERARCHY_GROUP_BY } from '../utils/cardDistribution.js';
    import { buildChildrenMap, hasChildren, getDisplayedAffiliation } from '../utils/cardTree.js';
    import CardFieldSettingsPanel from './CardFieldSettingsPanel.svelte';
    import { applyUpdateRules } from '../utils/ruleEngine.js';
    import { createDndContext, DND_CONTEXT_KEY } from '../context/dndContext.svelte.js';
    import { BOARD_CONTEXT_KEY } from '../context/boardContext.js';
    import type { BoardContext } from '../context/boardContext.js';
    import KanbanLane from './KanbanLane.svelte';
    import KanbanGroup from './KanbanGroup.svelte';
    import KanbanGroupTree from './KanbanGroupTree.svelte';
    import FilterBar from './FilterBar.svelte';
    import BoardSettingsPanel from './BoardSettingsPanel.svelte';
    import LaneSettingsPanel from './LaneSettingsPanel.svelte';

    type Props = {
        cards: CardData[];
        config: KanbanBoardConfig;
        fieldDefinitions?: FieldDefinition[];
        cardSnippet?: Snippet<[CardData]>;
        onCardMove?: (event: CardMoveEvent) => void;
        onConfigChange?: (event: ConfigChangeEvent) => void;
        onFilterChange?: (event: FilterChangeEvent) => void;
        onWarnings?: (warnings: RuleWarning[]) => void;
    };

    const {
        cards,
        config,
        fieldDefinitions = [],
        cardSnippet,
        onCardMove,
        onConfigChange,
        onFilterChange,
        onWarnings,
    }: Props = $props();

    const dnd = createDndContext();
    setContext(DND_CONTEXT_KEY, dnd);

    // tooltipDelay はローカル状態で管理し、設定変更に追従できるようゲッターで公開する
    let tooltipDelay = $state(config.tooltipDelay ?? 400);
    let cardGroupDisplay = $state<boolean>(config.cardGroupDisplay ?? false);
    let expandedIds = $state<Set<string>>(new Set());
    let focusedCardId = $state<string | undefined>(undefined);

    const boardCtx: BoardContext = {
        get tooltipDelay() { return tooltipDelay; },
        get cardGroupDisplay() { return cardGroupDisplay; },
        get expandedIds() { return expandedIds; },
        get focusedCardId() { return focusedCardId; },
        get visibleCardFields() { return visibleCardFields; },
        get fieldLabels() { return fieldLabels; },
        setFocusedCard(id) { focusedCardId = id; },
        toggleExpand(id) {
            const next = new Set(expandedIds);
            if (next.has(id)) {
                next.delete(id);
                // 集約時はフォーカスをクリアしない（handleClose が制御する）
            } else {
                next.add(id);
                focusedCardId = id; // 展開時に新生成カードをフォーカス対象に
            }
            expandedIds = next;
        },
        focusCardGroup(id) {
            const el = boardEl?.querySelector(`[data-card-group-id="${id}"]`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },
        getChildCards: (id) => childrenMap.get(id) ?? [],
        getCard: (id) => cards.find(c => c.id === id),
        affiliationFor: (card) => getDisplayedAffiliation(card.hierarchy, isHierarchyMode, headingLevel, showUnits),
        getGeneratedGroups(rootId) {
            const result: CardData[] = [];
            const walk = (id: string) => {
                for (const child of (childrenMap.get(id) ?? [])) {
                    const childHasKids = (childrenMap.get(child.id) ?? []).length > 0;
                    if (expandedIds.has(child.id) && childHasKids) result.push(child);
                    walk(child.id);
                }
            };
            walk(rootId);
            return result;
        },
    };
    setContext(BOARD_CONTEXT_KEY, boardCtx);

    let boardEl: HTMLElement | null = $state(null);

    $effect(() => {
        if (boardEl) dnd.setBoardEl(boardEl);
    });

    // ローカルステートを初期 config から一度だけ初期化する。
    // $effect で config prop から再初期化すると、onCardMove など無関係なイベント後に
    // config が更新されるたびに groupBy などのユーザー設定がリセットされてしまうため、
    // イベントの連続性を保つためにここでは静的初期化のみを行う。
    let globalFilter = $state<FilterGroup | undefined>(config.globalFilter);
    let lanes = $state<LaneDefinition[]>([...config.lanes].sort((a, b) => a.order - b.order));
    let groupBy = $state<string | undefined>(config.groupBy);
    let allowCrossGroupMove = $state<boolean>(config.allowCrossGroupMove ?? false);
    let cardTitleMultiline = $state<boolean>(config.cardTitleMultiline ?? false);
    let scrollMode = $state<'unified' | 'individual'>(config.scrollMode ?? 'unified');
    let laneLayout = $state<'fit' | 'group-scroll'>(config.laneLayout ?? 'fit');
    let theme = $state<'light' | 'dark'>(config.theme ?? 'dark');
    let headingLevel = $state<number>(config.headingLevel ?? 2);
    let showUnits = $state<boolean>(config.showUnits ?? false);
    let visibleCardFields = $state<string[]>(config.visibleCardFields ?? []);
    let showLaneSettings = $state(false);
    let showCardFieldSettings = $state(false);

    // 非表示レーンを除いた描画用レーン（カード配分は lanes 全体を使う）
    const visibleLanes = $derived(lanes.filter(l => l.visible !== false));

    const childrenMap = $derived(buildChildrenMap(cards));
    const fieldLabels = $derived(new Map(fieldDefinitions.map(fd => [fd.key, fd.label])));

    // cardGroupDisplay ON 時は非ルートカードをレーン配分から除外する（0018-9）
    const _idSet = $derived(new Set(cards.map(c => c.id)));
    const rootCards = $derived(
        cardGroupDisplay
            ? cards.filter(c => !(c.parentId && _idSet.has(c.parentId)))
            : cards
    );

    const isHierarchyMode = $derived(groupBy === HIERARCHY_GROUP_BY);
    const isGroupMode = $derived(!!groupBy);

    const cardMap = $derived(
        isGroupMode ? new Map() : distributeCards(rootCards, lanes, globalFilter)
    );

    const _hierarchyResult = $derived(
        isHierarchyMode
            ? distributeCardsByHierarchy(rootCards, lanes, headingLevel, showUnits, config.groups, globalFilter)
            : null
    );

    const groupCardMap = $derived(
        isHierarchyMode
            ? (_hierarchyResult?.groupCardMap ?? new Map())
            : isGroupMode
                ? distributeCardsByGroup(rootCards, lanes, groupBy!, config.groups, globalFilter)
                : new Map()
    );

    const groupTree = $derived(buildGroupTree(groupCardMap, config.groups, _hierarchyResult?.segmentKindById));

    function getGroupLabel(groupId: string): string {
        if (groupId === UNGROUPED_ID) return '（未分類）';
        const def = config.groups?.find(g => g.id === groupId);
        if (def) return def.label;
        // GroupDefinition がない場合は groupId の最後のパーツをラベルにする
        const parts = groupId.split(' / ');
        return parts[parts.length - 1];
    }

    function handleFilterChange(filter: FilterGroup | undefined) {
        globalFilter = filter;
        onFilterChange?.({ filter });
    }

    function handleGroupByChange(e: Event) {
        const value = (e.target as HTMLSelectElement).value;
        groupBy = value || undefined;
        onConfigChange?.({
            config: { ...config, groupBy: groupBy, allowCrossGroupMove },
        });
    }

    function handleSettingsChange(newConfig: KanbanBoardConfig) {
        allowCrossGroupMove = newConfig.allowCrossGroupMove ?? false;
        cardTitleMultiline = newConfig.cardTitleMultiline ?? false;
        scrollMode = newConfig.scrollMode ?? 'unified';
        laneLayout = newConfig.laneLayout ?? 'fit';
        theme = newConfig.theme ?? 'dark';
        tooltipDelay = newConfig.tooltipDelay ?? 400;
        headingLevel = newConfig.headingLevel ?? 2;
        showUnits = newConfig.showUnits ?? false;
        cardGroupDisplay = newConfig.cardGroupDisplay ?? false;
        visibleCardFields = newConfig.visibleCardFields ?? [];
        onConfigChange?.({ config: newConfig });
    }

    function handleVisibleCardFieldsChange(keys: string[]) {
        visibleCardFields = keys;
        onConfigChange?.({ config: { ...currentConfig, visibleCardFields: keys } });
    }

    function handleCardGroupDisplay(e: Event) {
        cardGroupDisplay = (e.target as HTMLInputElement).checked;
        if (!cardGroupDisplay) { expandedIds = new Set(); focusedCardId = undefined; }
        onConfigChange?.({ config: { ...currentConfig, cardGroupDisplay } });
    }

    function expandAll() {
        const next = new Set<string>();
        for (const c of cards) if (hasChildren(c, childrenMap)) next.add(c.id);
        expandedIds = next;
    }

    function collapseAll() {
        expandedIds = new Set();
        focusedCardId = undefined;
    }

    function handleHeadingLevel(delta: number) {
        headingLevel = Math.max(1, headingLevel + delta);
        onConfigChange?.({ config: { ...currentConfig, headingLevel } });
    }

    function handleShowUnits(e: Event) {
        showUnits = (e.target as HTMLInputElement).checked;
        onConfigChange?.({ config: { ...currentConfig, showUnits } });
    }

    function handlePointerMove(e: PointerEvent) {
        dnd.updateDrag(e, allowCrossGroupMove);
    }

    function handlePointerUp() {
        dnd.commitDrop(({ card, sourceLaneId, targetLaneId, stateChanged }) => {
            const targetLane = lanes.find(l => l.id === targetLaneId);
            if (!targetLane) return;
            let updatedCard = card;
            let warnings: RuleWarning[] = [];
            if (stateChanged) {
                const result = applyUpdateRules(card, targetLane.updateRules);
                updatedCard = result.card;
                warnings = result.warnings;
                if (warnings.length > 0) onWarnings?.(warnings);
            }
            onCardMove?.({ card, updatedCard, sourceLaneId, targetLaneId, warnings, stateChanged });
        });
    }

    function handleLanesChange(updatedLanes: LaneDefinition[]) {
        lanes = [...updatedLanes].sort((a, b) => a.order - b.order);
        onConfigChange?.({ config: { ...currentConfig, lanes } });
    }

    function handlePointerCancel() {
        dnd.cancelDrag();
    }

    const currentConfig = $derived<KanbanBoardConfig>({
        ...config,
        lanes,
        globalFilter,
        groupBy,
        allowCrossGroupMove,
        cardTitleMultiline,
        scrollMode,
        laneLayout,
        theme,
        tooltipDelay,
        headingLevel,
        showUnits,
        cardGroupDisplay,
        visibleCardFields,
    });
</script>

<div
    class="kanban-board"
    class:kanban-board--title-multiline={cardTitleMultiline}
    class:kanban-board--scroll-unified={scrollMode === 'unified'}
    class:kanban-board--scroll-individual={scrollMode === 'individual'}
    class:kanban-board--lane-fit={laneLayout === 'fit'}
    class:kanban-board--lane-group-scroll={laneLayout === 'group-scroll'}
    class:kanban-board--theme-light={theme === 'light'}
    class:kanban-board--theme-dark={theme === 'dark'}
    bind:this={boardEl}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerCancel}
>
    <div class="kanban-toolbar">
        <div class="kanban-filter-row">
            <FilterBar
                filter={globalFilter}
                {fieldDefinitions}
                onChange={handleFilterChange}
            />

            <div class="kanban-groupby">
                <label class="kanban-groupby-label" for="kanban-groupby-select">グループ</label>
                <select
                    id="kanban-groupby-select"
                    class="kanban-groupby-select"
                    value={groupBy ?? ''}
                    onchange={handleGroupByChange}
                >
                    <option value="">なし</option>
                    <option value={HIERARCHY_GROUP_BY}>階層</option>
                    {#each fieldDefinitions.filter(fd => fd.key !== 'section') as fd}
                        <option value={fd.key}>{fd.label}</option>
                    {/each}
                </select>

                {#if isHierarchyMode}
                    <div class="kanban-hierarchy-controls">
                        <span class="kanban-groupby-label">heading</span>
                        <button class="depth-btn" onclick={() => handleHeadingLevel(-1)} disabled={headingLevel <= 1}>−</button>
                        <span class="kanban-groupby-label">{headingLevel}</span>
                        <button class="depth-btn" onclick={() => handleHeadingLevel(1)}>＋</button>
                        <label class="kanban-groupby-label kanban-units-label">
                            <input type="checkbox" checked={showUnits} onchange={handleShowUnits} />
                            ユニット表示
                        </label>
                    </div>
                {/if}
            </div>

            <div class="kanban-cardgroup-controls">
                <label class="kanban-groupby-label kanban-units-label">
                    <input type="checkbox" checked={cardGroupDisplay} onchange={handleCardGroupDisplay} />
                    カードグループ
                </label>
                {#if cardGroupDisplay}
                    <button class="depth-btn" onclick={expandAll}>全展開</button>
                    <button class="depth-btn" onclick={collapseAll}>全集約</button>
                {/if}
            </div>

            <div class="kanban-settings-slot">
                <BoardSettingsPanel
                    config={currentConfig}
                    onChange={handleSettingsChange}
                    onOpenLaneSettings={() => (showLaneSettings = true)}
                    onOpenCardFieldSettings={() => (showCardFieldSettings = true)}
                />
            </div>
        </div>
    </div>

    {#if isGroupMode}
        <div class="kanban-group-mode">
            <div class="kanban-groups">
                {#each groupTree as node (node.id)}
                    <KanbanGroupTree
                        {node}
                        lanes={visibleLanes}
                        {groupCardMap}
                        {cardSnippet}
                        {getGroupLabel}
                        {laneLayout}
                        {scrollMode}
                    />
                {/each}
            </div>
        </div>
    {:else}
        <div class="kanban-lanes">
            {#each visibleLanes as lane (lane.id)}
                <KanbanLane
                    {lane}
                    cards={cardMap.get(lane.id) ?? []}
                    {cardSnippet}
                />
            {/each}
        </div>
    {/if}

    {#if showLaneSettings}
        <LaneSettingsPanel
            {lanes}
            onChange={handleLanesChange}
            onClose={() => (showLaneSettings = false)}
        />
    {/if}

    {#if showCardFieldSettings}
        <CardFieldSettingsPanel
            {fieldDefinitions}
            {visibleCardFields}
            onChange={handleVisibleCardFieldsChange}
            onClose={() => (showCardFieldSettings = false)}
        />
    {/if}
</div>

<style>
    /* 方針B: 外部アプリのスタイルがライブラリ内に漏れ込まないよう隔離する。
     * 寸法に影響する継承プロパティを明示的に初期化し、外部の素のセレクタ
     * （div・* など）由来のスタイルによってレイアウトが変わらないようにする。 */
    .kanban-board {
        display: flex;
        flex-direction: column;
        height: 100%;
        position: relative;
        background: var(--kanban-bg, #f0f4f8);
        font-family: var(--kanban-font, system-ui, sans-serif);
        box-sizing: border-box;
        line-height: normal;
        font-size: 14px;
        margin: 0;
        padding: 0;
    }

    /* 内部要素の box-sizing を統一する */
    :global(.kanban-board *),
    :global(.kanban-board *::before),
    :global(.kanban-board *::after) {
        box-sizing: border-box;
    }

    .kanban-toolbar {
        border-bottom: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        background: var(--kanban-toolbar-bg, #ffffff);
        margin: 0;
        padding: 0;
    }

    .kanban-filter-row {
        display: flex;
        align-items: center;
        padding: 8px 12px;
        gap: 8px;
    }

    .kanban-groupby {
        display: flex;
        align-items: center;
        gap: 5px;
    }

    .kanban-groupby-label {
        font-size: 0.78rem;
        color: var(--kanban-btn-color, #64748b);
        white-space: nowrap;
        font-weight: 500;
    }

    .kanban-groupby-select {
        padding: 4px 24px 4px 8px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 6px;
        background: var(--kanban-btn-bg, #f8fafc);
        color: var(--kanban-btn-color, #334155);
        font-size: 0.82rem;
        cursor: pointer;
        appearance: auto;
        max-width: 160px;
    }

    .kanban-groupby-select:focus {
        outline: none;
        border-color: var(--kanban-accent, #3b82f6);
    }

    .kanban-hierarchy-controls {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: 6px;
    }

    .kanban-units-label {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: 4px;
        cursor: pointer;
    }

    .depth-btn {
        padding: 2px 6px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 4px;
        background: var(--kanban-btn-bg, #f8fafc);
        color: var(--kanban-btn-color, #334155);
        font-size: 0.85rem;
        cursor: pointer;
        line-height: 1;
    }

    .depth-btn:hover:not(:disabled) {
        background: var(--kanban-btn-hover-bg, #f1f5f9);
    }

    .depth-btn:disabled {
        opacity: 0.4;
        cursor: not-allowed;
    }

    .kanban-cardgroup-controls {
        display: flex;
        align-items: center;
        gap: 4px;
        margin-left: 4px;
    }

    .kanban-settings-slot {
        margin-left: auto;
    }

    .kanban-lanes {
        display: flex;
        gap: var(--kanban-lane-gap, 12px);
        padding: var(--kanban-lanes-padding, 16px);
        overflow-x: auto;
        flex: 1;
        align-items: flex-start;
    }

    .kanban-group-mode {
        display: flex;
        flex-direction: column;
        flex: 1;
        overflow: auto;
        margin: 0;
        padding: 0;
    }

    .kanban-groups {
        display: flex;
        flex-direction: column;
        flex: 1;
        margin: 0;
        padding: 0;
    }

    /* ============================================================
     * テーマ定義
     * 全コンポーネントが参照する CSS カスタムプロパティを集中管理する。
     * ============================================================ */

    /* --- ライトテーマ --- */
    .kanban-board--theme-light {
        --kanban-bg: #f0f4f8;
        --kanban-toolbar-bg: #ffffff;
        --kanban-toolbar-border: #e2e8f0;
        --kanban-btn-bg: #f8fafc;
        --kanban-btn-color: #64748b;
        --kanban-btn-hover-bg: #f1f5f9;
        --kanban-accent: #3b82f6;
        --kanban-lane-bg: #f8fafc;
        --kanban-lane-border: #e2e8f0;
        --kanban-lane-header-bg: #f1f5f9;
        --kanban-lane-title-color: #334155;
        --kanban-lane-count-bg: #e2e8f0;
        --kanban-lane-count-color: #64748b;
        --kanban-card-bg: #ffffff;
        --kanban-card-border: #e2e8f0;
        --kanban-card-id-color: #94a3b8;
        --kanban-card-key-color: #64748b;
        --kanban-card-value-color: #1e293b;
        --kanban-insertion-color: #3b82f6;
        --kanban-group-accent: #3b82f6;
        --kanban-group-border: #e2e8f0;
        --kanban-group-header-bg: #e8edf3;
        --kanban-group-header-hover-bg: #dce3ec;
        --kanban-group-label-color: #1e293b;
        --kanban-group-count-bg: #cbd5e1;
        --kanban-group-count-color: #475569;
        --kanban-section-header-bg: #dde4ee;
        --kanban-section-header-hover-bg: #d1dae8;
        --kanban-group-children-border: #93c5fd;
        --kanban-group-children-border-l2: #bfdbfe;
        --kanban-group-children-border-l3: #dbeafe;
        --kanban-filter-bg: #ffffff;
        --kanban-filter-border: #e2e8f0;
        --kanban-filter-nested-bg: #f8fafc;
        --kanban-filter-nested-border: #cbd5e1;
        --kanban-text-primary: #1e293b;
        --kanban-text-secondary: #475569;
        --kanban-text-muted: #94a3b8;
        --kanban-surface: #ffffff;
        --kanban-filter-active-bg: #eff6ff;
        --kanban-danger: #ef4444;
        --kanban-danger-bg: #fee2e2;
    }

    /* --- ダークテーマ（既定） --- */
    .kanban-board--theme-dark {
        --kanban-bg: #0f172a;
        --kanban-toolbar-bg: #1e293b;
        --kanban-toolbar-border: #334155;
        --kanban-btn-bg: #334155;
        --kanban-btn-color: #94a3b8;
        --kanban-btn-hover-bg: #475569;
        --kanban-accent: #3b82f6;
        --kanban-lane-bg: #1e293b;
        --kanban-lane-border: #334155;
        --kanban-lane-header-bg: #0f172a;
        --kanban-lane-title-color: #f1f5f9;
        --kanban-lane-count-bg: #334155;
        --kanban-lane-count-color: #94a3b8;
        --kanban-card-bg: #334155;
        --kanban-card-border: #475569;
        --kanban-card-id-color: #64748b;
        --kanban-card-key-color: #64748b;
        --kanban-card-value-color: #f1f5f9;
        --kanban-insertion-color: #3b82f6;
        --kanban-group-accent: #3b82f6;
        --kanban-group-border: #334155;
        --kanban-group-header-bg: #172033;
        --kanban-group-header-hover-bg: #1f2e47;
        --kanban-group-label-color: #f1f5f9;
        --kanban-group-count-bg: #334155;
        --kanban-group-count-color: #94a3b8;
        --kanban-section-header-bg: #0f1e33;
        --kanban-section-header-hover-bg: #162540;
        --kanban-group-children-border: #3b82f6;
        --kanban-group-children-border-l2: #2563eb;
        --kanban-group-children-border-l3: #1d4ed8;
        --kanban-filter-bg: #1e293b;
        --kanban-filter-border: #334155;
        --kanban-filter-nested-bg: #0f172a;
        --kanban-filter-nested-border: #334155;
        --kanban-text-primary: #f1f5f9;
        --kanban-text-secondary: #94a3b8;
        --kanban-text-muted: #64748b;
        --kanban-surface: #1e293b;
        --kanban-filter-active-bg: #1e3a5f;
        --kanban-danger: #f87171;
        --kanban-danger-bg: #451a1a;
    }

    /* === スクロールモード: 全体スクロール（既定） ===
     * 方針 C: グループヘッダーとレーンタイトルバーは kanban-group-sticky-header として
     * 単一の sticky ブロックへ統合済み。top: var(--kanban-group-header-height) への依存を排除。
     * 方針 D（制約）: overflow-x: auto は Chrome でも縦 sticky 基準コンテナを確立するため、
     * overflow-y: clip のみではページスクロール基準への変更が不可能。
     * 外部アプリが高さ制約を与えてくれる場合（board に定義高さが伝わる場合）は
     * kanban-group-mode が内部スクロールし sticky が機能する。
     * kanban-group-mode の overflow: auto と width: max-content で横スクロールを実現する。 */
    .kanban-board--scroll-unified .kanban-group-mode {
        overflow: auto;
    }

    /* kanban-groups に width: max-content を付与してコンテンツ幅を横スクロールコンテナへ伝える */
    .kanban-board--scroll-unified .kanban-groups {
        width: max-content;
    }

    /* 統合モードでは kanban-group-body が横スクロールコンテナにならないようにする。
     * kanban-group-mode が一元的にスクロールを担う。 */
    :global(.kanban-board--scroll-unified .kanban-group-body) {
        overflow-x: visible;
        border-bottom: none;
    }

    :global(.kanban-board--scroll-unified .kanban-group:last-child .kanban-group-body) {
        border-bottom: none;
    }

    /* === スクロールモード: 個別スクロール ===
     * 外側の横スクロールを clip して、各 KanbanGroup の kanban-group-body が
     * overflow-x: auto で独立スクロールする既定動作を活かす。 */
    .kanban-board--scroll-individual .kanban-group-mode {
        overflow-x: clip;
    }
</style>
