<script lang="ts">
    import type { Snippet } from 'svelte';
    import type { FilterGroup, FilterCondition, ComparisonOperator } from '../models/filter.js';
    import { isFilterGroup } from '../models/filter.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';

    type Props = {
        filter: FilterGroup;
        fieldDefinitions?: FieldDefinition[];
        onChange: (filter: FilterGroup) => void;
        depth?: number;
        removeSelf?: Snippet;
    };

    const { filter, fieldDefinitions = [], onChange, depth = 0, removeSelf }: Props = $props();

    const operators: { value: ComparisonOperator; label: string }[] = [
        { value: 'eq', label: '=' },
        { value: 'neq', label: '≠' },
        { value: 'gt', label: '>' },
        { value: 'gte', label: '>=' },
        { value: 'lt', label: '<' },
        { value: 'lte', label: '<=' },
        { value: 'contains', label: '含む' },
        { value: 'not_contains', label: '含まない' },
        { value: 'starts_with', label: '前方一致' },
        { value: 'ends_with', label: '後方一致' },
        { value: 'is_empty', label: '空' },
        { value: 'is_not_empty', label: '空でない' },
        { value: 'array_includes', label: '配列に含む' },
        { value: 'array_not_includes', label: '配列に含まない' },
    ];

    const noValueOperators: ComparisonOperator[] = ['is_empty', 'is_not_empty'];

    function updateLogic(logic: 'and' | 'or') {
        onChange({ ...filter, logic });
    }

    function updateCondition(index: number, updated: FilterCondition | FilterGroup) {
        const conditions = [...filter.conditions];
        conditions[index] = updated;
        onChange({ ...filter, conditions });
    }

    function addCondition() {
        const newCond: FilterCondition = { key: '', operator: 'eq', value: '' };
        onChange({ ...filter, conditions: [...filter.conditions, newCond] });
    }

    function addGroup() {
        const newGroup: FilterGroup = { logic: 'and', conditions: [] };
        onChange({ ...filter, conditions: [...filter.conditions, newGroup] });
    }

    function removeCondition(index: number) {
        const conditions = filter.conditions.filter((_, i) => i !== index);
        onChange({ ...filter, conditions });
    }

    function updateConditionKey(index: number, key: string) {
        const cond = filter.conditions[index];
        if (!isFilterGroup(cond)) {
            updateCondition(index, { ...cond, key });
        }
    }

    function updateConditionOperator(index: number, operator: ComparisonOperator) {
        const cond = filter.conditions[index];
        if (!isFilterGroup(cond)) {
            const updated: FilterCondition = { ...cond, operator };
            if (noValueOperators.includes(operator)) {
                delete updated.value;
            }
            updateCondition(index, updated);
        }
    }

    function updateConditionValue(index: number, value: string) {
        const cond = filter.conditions[index];
        if (!isFilterGroup(cond)) {
            updateCondition(index, { ...cond, value });
        }
    }
</script>

<div class="filter-builder" class:nested={depth > 0}>
    <div class="filter-builder-header">
        <div class="logic-toggle">
            <button
                class="logic-btn"
                class:active={filter.logic === 'and'}
                onclick={() => updateLogic('and')}
            >AND</button>
            <button
                class="logic-btn"
                class:active={filter.logic === 'or'}
                onclick={() => updateLogic('or')}
            >OR</button>
        </div>
        {#if removeSelf}
            {@render removeSelf()}
        {/if}
    </div>

    <div class="filter-conditions">
        {#each filter.conditions as cond, i}
            {#if isFilterGroup(cond)}
                <div class="condition-row group-row">
                    <FilterBuilder
                        filter={cond}
                        {fieldDefinitions}
                        onChange={(updated) => updateCondition(i, updated)}
                        depth={depth + 1}
                        removeSelf={() => removeCondition(i)}
                    />
                </div>
            {:else}
                <div class="condition-row">
                    {#if fieldDefinitions.length > 0}
                        <select
                            class="key-select"
                            value={cond.key}
                            onchange={(e) => updateConditionKey(i, (e.target as HTMLSelectElement).value)}
                        >
                            <option value="">-- キー --</option>
                            {#each fieldDefinitions as fd}
                                <option value={fd.key}>{fd.label}</option>
                            {/each}
                        </select>
                    {:else}
                        <input
                            class="key-input"
                            type="text"
                            placeholder="キー"
                            value={cond.key}
                            oninput={(e) => updateConditionKey(i, (e.target as HTMLInputElement).value)}
                        />
                    {/if}

                    <select
                        class="operator-select"
                        value={cond.operator}
                        onchange={(e) => updateConditionOperator(i, (e.target as HTMLSelectElement).value as ComparisonOperator)}
                    >
                        {#each operators as op}
                            <option value={op.value}>{op.label}</option>
                        {/each}
                    </select>

                    {#if !noValueOperators.includes(cond.operator)}
                        <input
                            class="value-input"
                            type="text"
                            placeholder="値"
                            value={String(cond.value ?? '')}
                            oninput={(e) => updateConditionValue(i, (e.target as HTMLInputElement).value)}
                        />
                    {/if}

                    <button class="remove-btn" onclick={() => removeCondition(i)}>✕</button>
                </div>
            {/if}
        {/each}
    </div>

    <div class="filter-actions">
        <button class="add-btn" onclick={addCondition}>+ 条件</button>
        <button class="add-btn" onclick={addGroup}>+ グループ</button>
    </div>
</div>

<style>
    .filter-builder {
        border: 1px solid var(--kanban-filter-border, #e2e8f0);
        border-radius: 6px;
        padding: 8px;
        background: var(--kanban-filter-bg, #ffffff);
    }

    .filter-builder.nested {
        background: var(--kanban-filter-nested-bg, #f8fafc);
        border-color: var(--kanban-filter-nested-border, #cbd5e1);
        width: 100%;
    }

    .filter-builder-header {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;
    }

    .logic-toggle {
        display: flex;
        gap: 2px;
    }

    .logic-btn {
        padding: 2px 10px;
        font-size: 0.75rem;
        font-weight: 600;
        border: 1px solid var(--kanban-filter-border, #e2e8f0);
        border-radius: 4px;
        background: transparent;
        cursor: pointer;
        color: #64748b;
    }

    .logic-btn.active {
        background: var(--kanban-accent, #3b82f6);
        color: white;
        border-color: var(--kanban-accent, #3b82f6);
    }

    .filter-conditions {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-bottom: 8px;
    }

    .condition-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    .group-row {
        width: 100%;
    }

    .key-select,
    .key-input,
    .operator-select,
    .value-input {
        padding: 4px 8px;
        border: 1px solid var(--kanban-filter-border, #e2e8f0);
        border-radius: 4px;
        font-size: 0.82rem;
        background: #ffffff;
    }

    .key-select,
    .key-input {
        min-width: 100px;
    }

    .value-input {
        min-width: 80px;
        flex: 1;
    }

    .remove-btn {
        padding: 3px 7px;
        border: none;
        background: transparent;
        color: #94a3b8;
        cursor: pointer;
        font-size: 0.8rem;
        border-radius: 3px;
    }

    .remove-btn:hover {
        background: #fee2e2;
        color: #ef4444;
    }

    .filter-actions {
        display: flex;
        gap: 6px;
    }

    .add-btn {
        padding: 3px 10px;
        font-size: 0.78rem;
        border: 1px dashed var(--kanban-filter-border, #cbd5e1);
        border-radius: 4px;
        background: transparent;
        cursor: pointer;
        color: #64748b;
    }

    .add-btn:hover {
        background: #f1f5f9;
    }
</style>
