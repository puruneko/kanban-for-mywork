<script lang="ts">
    import type { LaneDefinition } from '../models/lane.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';
    import type { FilterGroup } from '../models/filter.js';
    import type { UpdateOperation } from '../models/updateRule.js';
    import FilterBuilder from './FilterBuilder.svelte';
    import UpdateRuleEditor from './UpdateRuleEditor.svelte';

    type Props = {
        lanes: LaneDefinition[];
        fieldDefinitions?: FieldDefinition[];
        onChange: (lanes: LaneDefinition[]) => void;
    };

    const { lanes, fieldDefinitions = [], onChange }: Props = $props();

    let expandedLaneId = $state<string | null>(null);
    let activeTab = $state<'filter' | 'rules'>('filter');

    function toggleLane(laneId: string) {
        if (expandedLaneId === laneId) {
            expandedLaneId = null;
        } else {
            expandedLaneId = laneId;
        }
    }

    function updateLaneFilter(laneId: string, filter: FilterGroup) {
        const updated = lanes.map(l => l.id === laneId ? { ...l, filter } : l);
        onChange(updated);
    }

    function updateLaneRules(laneId: string, rules: UpdateOperation[]) {
        const updated = lanes.map(l => l.id === laneId ? { ...l, updateRules: rules } : l);
        onChange(updated);
    }
</script>

<div class="lane-definition-bar">
    {#each lanes as lane (lane.id)}
        <div class="lane-def" style="width: var(--kanban-lane-width, 280px); min-width: var(--kanban-lane-width, 280px)">
            <button
                class="lane-def-toggle"
                class:expanded={expandedLaneId === lane.id}
                onclick={() => toggleLane(lane.id)}
            >
                <span>⚙</span>
                <span class="lane-def-name">{lane.title}</span>
                {#if lane.filter.conditions.length > 0}
                    <span class="badge filter-badge">{lane.filter.conditions.length}F</span>
                {/if}
                {#if lane.updateRules.length > 0}
                    <span class="badge rule-badge">{lane.updateRules.length}R</span>
                {/if}
                <span class="chevron">{expandedLaneId === lane.id ? '▲' : '▼'}</span>
            </button>

            {#if expandedLaneId === lane.id}
                <div class="lane-def-panel">
                    <div class="tab-bar">
                        <button
                            class="tab-btn"
                            class:active={activeTab === 'filter'}
                            onclick={() => activeTab = 'filter'}
                        >フィルタ条件</button>
                        <button
                            class="tab-btn"
                            class:active={activeTab === 'rules'}
                            onclick={() => activeTab = 'rules'}
                        >更新ルール</button>
                    </div>

                    {#if activeTab === 'filter'}
                        <FilterBuilder
                            filter={lane.filter}
                            {fieldDefinitions}
                            onChange={(f) => updateLaneFilter(lane.id, f)}
                        />
                    {:else}
                        <UpdateRuleEditor
                            rules={lane.updateRules}
                            {fieldDefinitions}
                            onChange={(r) => updateLaneRules(lane.id, r)}
                        />
                    {/if}
                </div>
            {/if}
        </div>
    {/each}
</div>

<style>
    .lane-definition-bar {
        display: flex;
        gap: var(--kanban-lane-gap, 12px);
        align-items: flex-start;
    }

    .lane-def {
        display: flex;
        flex-direction: column;
        position: relative;
    }

    .lane-def-toggle {
        display: flex;
        align-items: center;
        gap: 5px;
        padding: 3px 8px;
        border: 1px solid var(--kanban-lane-border, #e2e8f0);
        border-radius: 5px;
        background: transparent;
        cursor: pointer;
        font-size: 0.78rem;
        color: #64748b;
        width: 100%;
        text-align: left;
    }

    .lane-def-toggle.expanded {
        background: #f1f5f9;
        border-color: var(--kanban-accent, #3b82f6);
        color: var(--kanban-accent, #3b82f6);
    }

    .lane-def-name {
        flex: 1;
        font-weight: 500;
    }

    .badge {
        font-size: 0.68rem;
        border-radius: 4px;
        padding: 1px 5px;
        font-weight: 600;
    }

    .filter-badge {
        background: #dbeafe;
        color: #1d4ed8;
    }

    .rule-badge {
        background: #dcfce7;
        color: #15803d;
    }

    .chevron {
        font-size: 0.65rem;
    }

    .lane-def-panel {
        position: absolute;
        top: calc(100% + 4px);
        left: 0;
        z-index: 100;
        background: #ffffff;
        border: 1px solid #e2e8f0;
        border-radius: 8px;
        padding: 10px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.12);
        width: 340px;
        max-width: 90vw;
    }

    .tab-bar {
        display: flex;
        gap: 2px;
        margin-bottom: 8px;
    }

    .tab-btn {
        flex: 1;
        padding: 4px;
        border: 1px solid #e2e8f0;
        border-radius: 4px;
        background: transparent;
        cursor: pointer;
        font-size: 0.78rem;
        color: #64748b;
    }

    .tab-btn.active {
        background: var(--kanban-accent, #3b82f6);
        color: white;
        border-color: var(--kanban-accent, #3b82f6);
    }
</style>
