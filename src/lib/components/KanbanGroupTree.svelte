<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { LaneDefinition } from '../models/lane.js';
    import type { GroupTreeNode } from '../utils/cardDistribution.js';
    import KanbanGroup from './KanbanGroup.svelte';
    import KanbanGroupTree from './KanbanGroupTree.svelte';

    type Props = {
        node: GroupTreeNode;
        lanes: LaneDefinition[];
        groupCardMap: Map<string, Map<string, CardData[]>>;
        cardSnippet?: Snippet<[CardData]>;
        getGroupLabel: (id: string) => string;
        laneLayout?: 'fit' | 'group-scroll';
        scrollMode?: 'unified' | 'individual';
        depth?: number;
    };

    const { node, lanes, groupCardMap, cardSnippet, getGroupLabel, laneLayout = 'fit', scrollMode = 'unified', depth = 0 }: Props = $props();

    // 仮想親ヘッダーの折り畳み状態
    let collapsed = $state(false);

    const hasChildren = $derived(node.children.length > 0);

    // このノードと配下の全カード件数
    const totalCount = $derived(countAll(node));

    function countAll(n: GroupTreeNode): number {
        let count = 0;
        if (n.hasCards) {
            const laneMap = groupCardMap.get(n.id);
            if (laneMap) {
                for (const cards of laneMap.values()) count += cards.length;
            }
        }
        for (const child of n.children) count += countAll(child);
        return count;
    }
</script>

{#if node.hasCards}
    <!-- 直接カードがあるグループ -->
    <KanbanGroup
        groupId={node.id}
        groupLabel={getGroupLabel(node.id)}
        {lanes}
        cardMap={groupCardMap.get(node.id) ?? new Map()}
        {cardSnippet}
        {laneLayout}
        {scrollMode}
    />
{:else if hasChildren}
    <!-- 直接カードはないが子グループを持つ仮想親ヘッダー -->
    <button
        class="kanban-section-header"
        onclick={() => (collapsed = !collapsed)}
        aria-expanded={!collapsed}
    >
        <span class="kanban-section-chevron">{collapsed ? '▶' : '▼'}</span>
        <span class="kanban-section-name" class:kanban-section-name--unit={node.segmentKind === 'unit'}>{getGroupLabel(node.id)}</span>
        <span class="kanban-section-count">{totalCount}件</span>
        {#if collapsed}
            <span class="kanban-section-collapsed-hint">（折り畳み中）</span>
        {/if}
    </button>
{/if}

{#if hasChildren && !collapsed}
    <div class="kanban-group-children" data-depth={depth}>
        {#each node.children as child (child.id)}
            <KanbanGroupTree
                node={child}
                {lanes}
                {groupCardMap}
                {cardSnippet}
                {getGroupLabel}
                {laneLayout}
                {scrollMode}
                depth={depth + 1}
            />
        {/each}
    </div>
{/if}

<style>
    .kanban-section-header {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 8px 16px 6px;
        background: var(--kanban-section-header-bg, #dde4ee);
        border: none;
        border-top: 2px solid var(--kanban-group-accent, #3b82f6);
        cursor: pointer;
        text-align: left;
        transition: background 0.15s;
    }

    .kanban-section-header:hover {
        background: var(--kanban-section-header-hover-bg, #d1dae8);
    }

    .kanban-section-chevron {
        font-size: 0.65rem;
        color: var(--kanban-group-accent, #3b82f6);
        flex-shrink: 0;
        width: 12px;
    }

    .kanban-section-name {
        font-size: 0.88rem;
        font-weight: 700;
        color: var(--kanban-group-label-color, #1e293b);
        letter-spacing: 0.03em;
        text-transform: none;
    }

    .kanban-section-name--unit {
        font-size: 0.78rem;
        font-weight: 600;
        opacity: 0.85;
    }

    .kanban-section-count {
        font-size: 0.72rem;
        background: var(--kanban-group-count-bg, #c0cfe0);
        color: var(--kanban-group-count-color, #3d5475);
        border-radius: 10px;
        padding: 1px 8px;
        font-weight: 600;
    }

    .kanban-section-collapsed-hint {
        font-size: 0.72rem;
        color: var(--kanban-text-muted, #94a3b8);
        margin-left: 4px;
    }

    /*
     * 子グループのインデントコンテナ。
     * border-left によって「このグループは親の配下」であることを視覚的に示す。
     * depth=0 は最上位の子（depth=1 のグループが入る）を囲むコンテナ。
     */
    .kanban-group-children {
        border-left: 3px solid var(--kanban-group-children-border, #93c5fd);
        margin-left: 18px;
        margin-top: 0;
        margin-right: 0;
        margin-bottom: 0;
    }

    /* ネストが深くなるほど border-left を薄くする */
    .kanban-group-children[data-depth="1"] {
        border-left-color: var(--kanban-group-children-border-l2, #bfdbfe);
        margin-left: 14px;
    }

    .kanban-group-children[data-depth="2"] {
        border-left-color: var(--kanban-group-children-border-l3, #dbeafe);
        margin-left: 10px;
    }
</style>
