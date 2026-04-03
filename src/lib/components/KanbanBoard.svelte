<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { CardData } from '../models/card.js';
    import type { KanbanBoardConfig } from '../models/board.js';
    import type { LaneDefinition } from '../models/lane.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';
    import type { CardMoveEvent, ConfigChangeEvent, FilterChangeEvent } from '../models/events.js';
    import type { FilterGroup } from '../models/filter.js';
    import type { RuleWarning } from '../models/updateRule.js';
    import { distributeCards } from '../utils/cardDistribution.js';
    import KanbanLane from './KanbanLane.svelte';
    import FilterBar from './FilterBar.svelte';
    import LaneDefinitionBar from './LaneDefinitionBar.svelte';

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

    let globalFilter = $state<FilterGroup | undefined>(undefined);
    let lanes = $state<LaneDefinition[]>([]);

    $effect(() => {
        lanes = [...config.lanes].sort((a, b) => a.order - b.order);
        globalFilter = config.globalFilter;
    });

    const cardMap = $derived(distributeCards(cards, lanes, globalFilter));

    function handleFilterChange(filter: FilterGroup | undefined) {
        globalFilter = filter;
        onFilterChange?.({ filter });
    }

    function handleConfigChange(updatedLanes: LaneDefinition[]) {
        lanes = [...updatedLanes].sort((a, b) => a.order - b.order);
        onConfigChange?.({ config: { lanes: updatedLanes, globalFilter } });
    }

    function handleCardMove(event: CardMoveEvent) {
        onCardMove?.(event);
    }

    function handleWarnings(warnings: RuleWarning[]) {
        onWarnings?.(warnings);
    }
</script>

<div class="kanban-board">
    <div class="kanban-toolbar">
        <div class="kanban-filter-row">
            <FilterBar
                filter={globalFilter}
                {fieldDefinitions}
                onChange={handleFilterChange}
            />
        </div>
        <div class="kanban-definition-row">
            <LaneDefinitionBar
                {lanes}
                {fieldDefinitions}
                onChange={handleConfigChange}
            />
        </div>
    </div>

    <div class="kanban-lanes">
        {#each lanes as lane (lane.id)}
            <KanbanLane
                {lane}
                cards={cardMap.get(lane.id) ?? []}
                allLanes={lanes}
                {cardSnippet}
                onCardMove={handleCardMove}
                onWarnings={handleWarnings}
            />
        {/each}
    </div>
</div>

<style>
    .kanban-board {
        display: flex;
        flex-direction: column;
        height: 100%;
        background: var(--kanban-bg, #f0f4f8);
        font-family: var(--kanban-font, system-ui, sans-serif);
    }

    .kanban-toolbar {
        border-bottom: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        background: var(--kanban-toolbar-bg, #ffffff);
    }

    .kanban-filter-row {
        padding: 8px 12px;
        border-bottom: 1px solid var(--kanban-toolbar-border, #e2e8f0);
    }

    .kanban-definition-row {
        padding: 4px 12px;
        overflow-x: auto;
    }

    .kanban-lanes {
        display: flex;
        gap: var(--kanban-lane-gap, 12px);
        padding: var(--kanban-lanes-padding, 16px);
        overflow-x: auto;
        flex: 1;
        align-items: flex-start;
    }
</style>
