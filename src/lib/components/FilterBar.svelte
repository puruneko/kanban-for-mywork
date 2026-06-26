<script lang="ts">
    import type { FilterGroup } from '../models/filter.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';
    import FilterBuilder from './FilterBuilder.svelte';

    type Props = {
        filter: FilterGroup | undefined;
        fieldDefinitions?: FieldDefinition[];
        onChange: (filter: FilterGroup | undefined) => void;
    };

    const { filter, fieldDefinitions = [], onChange }: Props = $props();

    let isOpen = $state(false);

    const activeFilter = $derived(filter && filter.conditions.length > 0 ? filter : undefined);

    function initFilter(): FilterGroup {
        return { logic: 'and', conditions: [] };
    }

    function toggleOpen() {
        isOpen = !isOpen;
        if (isOpen && !filter) {
            onChange(initFilter());
        }
    }

    function clearFilter() {
        onChange(undefined);
        isOpen = false;
    }

    function handleFilterChange(updated: FilterGroup) {
        onChange(updated.conditions.length === 0 ? undefined : updated);
    }
</script>

<div class="filter-bar">
    <div class="filter-bar-header">
        <button
            class="filter-toggle-btn"
            class:active={!!activeFilter}
            onclick={toggleOpen}
        >
            <span class="filter-icon">⊟</span>
            フィルタ
            {#if activeFilter}
                <span class="filter-count">{activeFilter.conditions.length}</span>
            {/if}
        </button>

        {#if activeFilter}
            <button class="clear-btn" onclick={clearFilter}>クリア</button>
        {/if}
    </div>

    {#if isOpen}
        <div class="filter-bar-body">
            <FilterBuilder
                filter={filter ?? initFilter()}
                {fieldDefinitions}
                onChange={handleFilterChange}
            />
        </div>
    {/if}
</div>

<style>
    .filter-bar {
        display: flex;
        flex-direction: column;
        gap: 8px;
    }

    .filter-bar-header {
        display: flex;
        align-items: center;
        gap: 8px;
    }

    .filter-toggle-btn {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 4px 12px;
        border: 1px solid var(--kanban-filter-border, #e2e8f0);
        border-radius: 6px;
        background: transparent;
        cursor: pointer;
        font-size: 0.85rem;
        color: var(--kanban-text-secondary, #475569);
    }

    .filter-toggle-btn.active {
        border-color: var(--kanban-accent, #3b82f6);
        color: var(--kanban-accent, #3b82f6);
        background: var(--kanban-filter-active-bg, #eff6ff);
    }

    .filter-icon {
        font-size: 1rem;
    }

    .filter-count {
        background: var(--kanban-accent, #3b82f6);
        color: white;
        border-radius: 10px;
        padding: 0 6px;
        font-size: 0.72rem;
        font-weight: 600;
    }

    .clear-btn {
        padding: 4px 10px;
        border: none;
        background: transparent;
        color: var(--kanban-text-muted, #94a3b8);
        cursor: pointer;
        font-size: 0.8rem;
        text-decoration: underline;
    }

    .clear-btn:hover {
        color: var(--kanban-danger, #ef4444);
    }

    .filter-bar-body {
        max-width: 700px;
    }
</style>
