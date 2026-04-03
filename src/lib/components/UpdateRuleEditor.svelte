<script lang="ts">
    import type { UpdateOperation } from '../models/updateRule.js';
    import type { FieldDefinition } from '../models/fieldDefinition.js';

    type Props = {
        rules: UpdateOperation[];
        fieldDefinitions?: FieldDefinition[];
        onChange: (rules: UpdateOperation[]) => void;
    };

    const { rules, fieldDefinitions = [], onChange }: Props = $props();

    type OpType = UpdateOperation['type'];

    const opTypes: { value: OpType; label: string; needsValue: boolean; needsDelta: boolean }[] = [
        { value: 'set', label: 'セット (set)', needsValue: true, needsDelta: false },
        { value: 'increment', label: 'インクリメント (increment)', needsValue: false, needsDelta: true },
        { value: 'decrement', label: 'デクリメント (decrement)', needsValue: false, needsDelta: true },
        { value: 'delete', label: '削除 (delete)', needsValue: false, needsDelta: false },
        { value: 'array_append', label: '配列追加 (array_append)', needsValue: true, needsDelta: false },
        { value: 'array_remove', label: '配列削除 (array_remove)', needsValue: true, needsDelta: false },
        { value: 'toggle', label: '反転 (toggle)', needsValue: false, needsDelta: false },
        { value: 'clear', label: 'null化 (clear)', needsValue: false, needsDelta: false },
    ];

    function getOpMeta(type: OpType) {
        return opTypes.find(o => o.value === type) ?? opTypes[0];
    }

    function addRule() {
        const newRule: UpdateOperation = { type: 'set', key: '', value: '' };
        onChange([...rules, newRule]);
    }

    function removeRule(index: number) {
        onChange(rules.filter((_, i) => i !== index));
    }

    function updateRuleType(index: number, type: OpType) {
        const key = rules[index].key;
        let newRule: UpdateOperation;
        switch (type) {
            case 'set': newRule = { type, key, value: '' }; break;
            case 'increment': newRule = { type, key, delta: 1 }; break;
            case 'decrement': newRule = { type, key, delta: 1 }; break;
            case 'delete': newRule = { type, key }; break;
            case 'array_append': newRule = { type, key, value: '' }; break;
            case 'array_remove': newRule = { type, key, value: '' }; break;
            case 'toggle': newRule = { type, key }; break;
            case 'clear': newRule = { type, key }; break;
        }
        const updated = [...rules];
        updated[index] = newRule;
        onChange(updated);
    }

    function updateRuleKey(index: number, key: string) {
        const rule = rules[index];
        const updated = [...rules];
        updated[index] = { ...rule, key } as UpdateOperation;
        onChange(updated);
    }

    function updateRuleValue(index: number, value: string) {
        const rule = rules[index];
        if (rule.type === 'set' || rule.type === 'array_append' || rule.type === 'array_remove') {
            const updated = [...rules];
            updated[index] = { ...rule, value } as UpdateOperation;
            onChange(updated);
        }
    }

    function updateRuleDelta(index: number, delta: number) {
        const rule = rules[index];
        if (rule.type === 'increment' || rule.type === 'decrement') {
            const updated = [...rules];
            updated[index] = { ...rule, delta } as UpdateOperation;
            onChange(updated);
        }
    }

    function getRuleValue(rule: UpdateOperation): string {
        if ('value' in rule) return String(rule.value ?? '');
        return '';
    }

    function getRuleDelta(rule: UpdateOperation): number {
        if ('delta' in rule) return rule.delta;
        return 1;
    }
</script>

<div class="update-rule-editor">
    {#if rules.length === 0}
        <div class="empty-hint">ルールなし</div>
    {/if}
    {#each rules as rule, i}
        {@const meta = getOpMeta(rule.type)}
        <div class="rule-row">
            <select
                class="rule-type-select"
                value={rule.type}
                onchange={(e) => updateRuleType(i, (e.target as HTMLSelectElement).value as OpType)}
            >
                {#each opTypes as op}
                    <option value={op.value}>{op.label}</option>
                {/each}
            </select>

            {#if fieldDefinitions.length > 0}
                <select
                    class="rule-key-select"
                    value={rule.key}
                    onchange={(e) => updateRuleKey(i, (e.target as HTMLSelectElement).value)}
                >
                    <option value="">-- キー --</option>
                    {#each fieldDefinitions as fd}
                        <option value={fd.key}>{fd.label}</option>
                    {/each}
                </select>
            {:else}
                <input
                    class="rule-key-input"
                    type="text"
                    placeholder="キー"
                    value={rule.key}
                    oninput={(e) => updateRuleKey(i, (e.target as HTMLInputElement).value)}
                />
            {/if}

            {#if meta.needsValue}
                <input
                    class="rule-value-input"
                    type="text"
                    placeholder="値"
                    value={getRuleValue(rule)}
                    oninput={(e) => updateRuleValue(i, (e.target as HTMLInputElement).value)}
                />
            {/if}

            {#if meta.needsDelta}
                <input
                    class="rule-delta-input"
                    type="number"
                    placeholder="delta"
                    value={getRuleDelta(rule)}
                    oninput={(e) => updateRuleDelta(i, Number((e.target as HTMLInputElement).value))}
                />
            {/if}

            <button class="remove-btn" onclick={() => removeRule(i)}>✕</button>
        </div>
    {/each}
    <button class="add-rule-btn" onclick={addRule}>+ ルール追加</button>
</div>

<style>
    .update-rule-editor {
        display: flex;
        flex-direction: column;
        gap: 6px;
    }

    .empty-hint {
        font-size: 0.78rem;
        color: #94a3b8;
        font-style: italic;
    }

    .rule-row {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-wrap: wrap;
    }

    .rule-type-select,
    .rule-key-select,
    .rule-key-input,
    .rule-value-input,
    .rule-delta-input {
        padding: 3px 7px;
        border: 1px solid #e2e8f0;
        border-radius: 4px;
        font-size: 0.78rem;
        background: #ffffff;
    }

    .rule-type-select {
        min-width: 160px;
    }

    .rule-key-select,
    .rule-key-input {
        min-width: 90px;
    }

    .rule-value-input {
        min-width: 80px;
        flex: 1;
    }

    .rule-delta-input {
        width: 70px;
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

    .add-rule-btn {
        padding: 3px 10px;
        font-size: 0.78rem;
        border: 1px dashed #cbd5e1;
        border-radius: 4px;
        background: transparent;
        cursor: pointer;
        color: #64748b;
        align-self: flex-start;
    }

    .add-rule-btn:hover {
        background: #f1f5f9;
    }
</style>
