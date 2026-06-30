<script lang="ts">
    import type { FieldDefinition } from '../models/fieldDefinition.js';

    type Props = {
        fieldDefinitions: FieldDefinition[];
        visibleCardFields: string[];
        onChange?: (keys: string[]) => void;
        onClose?: () => void;
    };

    const { fieldDefinitions, visibleCardFields, onChange, onClose }: Props = $props();

    // title は必須表示のため除外
    const candidateFields = $derived(fieldDefinitions.filter(fd => fd.key !== 'title'));

    // ON の項目（visibleCardFields 順）→ OFF の項目（fieldDefinitions 順）
    type FieldItem = { key: string; label: string; on: boolean };

    let items = $state<FieldItem[]>(buildItems(visibleCardFields));

    $effect(() => {
        items = buildItems(visibleCardFields);
    });

    function buildItems(visible: string[]): FieldItem[] {
        const onItems = visible
            .map(key => candidateFields.find(fd => fd.key === key))
            .filter((fd): fd is FieldDefinition => fd !== undefined)
            .map(fd => ({ key: fd.key, label: fd.label, on: true }));
        const onKeys = new Set(visible);
        const offItems = candidateFields
            .filter(fd => !onKeys.has(fd.key))
            .map(fd => ({ key: fd.key, label: fd.label, on: false }));
        return [...onItems, ...offItems];
    }

    function emitChange() {
        const keys = items.filter(i => i.on).map(i => i.key);
        onChange?.(keys);
    }

    function toggleItem(key: string) {
        items = items.map(i => i.key === key ? { ...i, on: !i.on } : i);
        emitChange();
    }

    // ---- 並べ替え（ON 項目のみ）----
    let listEl: HTMLElement | null = $state(null);
    let dragKey = $state<string | null>(null);
    let dragIndex = $state<number | null>(null);
    let overIndex = $state<number | null>(null);

    function handleDragHandleDown(e: PointerEvent, index: number, key: string) {
        e.preventDefault();
        listEl?.setPointerCapture(e.pointerId);
        dragKey = key;
        dragIndex = index;
        overIndex = index;
    }

    function handleListPointerMove(e: PointerEvent) {
        if (dragIndex === null || !listEl) return;
        const els = listEl.querySelectorAll<HTMLElement>('[data-field-index]');
        for (let i = 0; i < els.length; i++) {
            const rect = els[i].getBoundingClientRect();
            if (e.clientY <= (rect.top + rect.bottom) / 2) {
                overIndex = i;
                return;
            }
        }
        overIndex = items.length;
    }

    function handleListPointerUp() {
        if (dragIndex !== null && overIndex !== null && dragIndex !== overIndex) {
            const insertAt = overIndex > dragIndex ? overIndex - 1 : overIndex;
            if (insertAt !== dragIndex) {
                const result = [...items];
                const [item] = result.splice(dragIndex, 1);
                result.splice(insertAt, 0, item);
                items = result;
                emitChange();
            }
        }
        dragKey = null;
        dragIndex = null;
        overIndex = null;
    }
</script>

<div class="card-field-overlay" onclick={onClose} role="presentation">
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="card-field-panel" onclick={(e) => e.stopPropagation()} role="dialog" aria-label="カード表示項目設定">
        <div class="panel-header">
            <h2 class="panel-title">カード表示項目</h2>
            <button class="close-btn" onclick={onClose} aria-label="閉じる">✕</button>
        </div>

        <p class="panel-hint">階層パスとタイトルは常に表示されます。それ以外のフィールドを選択してください。</p>

        <div
            class="field-list"
            bind:this={listEl}
            onpointermove={handleListPointerMove}
            onpointerup={handleListPointerUp}
            onpointercancel={handleListPointerUp}
        >
            {#each items as item, i (item.key)}
                {#if overIndex === i && dragIndex !== null && dragIndex !== i}
                    <div class="drop-indicator"></div>
                {/if}
                <div
                    class="field-item"
                    class:is-dragging={item.key === dragKey}
                    class:is-off={!item.on}
                    data-field-index={i}
                >
                    {#if item.on}
                        <button
                            class="drag-handle"
                            onpointerdown={(e) => handleDragHandleDown(e, i, item.key)}
                            aria-label="ドラッグして並べ替え"
                            tabindex="-1"
                        >⠿</button>
                    {:else}
                        <span class="drag-handle-placeholder"></span>
                    {/if}

                    <span class="field-label">{item.label}</span>
                    <span class="field-key">{item.key}</span>

                    <button
                        class="visibility-btn"
                        class:is-off={!item.on}
                        onclick={() => toggleItem(item.key)}
                        aria-label={item.on ? '非表示にする' : '表示する'}
                    >
                        {item.on ? '表示' : '非表示'}
                    </button>
                </div>
            {/each}
            {#if overIndex === items.length && dragIndex !== null}
                <div class="drop-indicator"></div>
            {/if}
        </div>

        <div class="panel-footer">
            <button class="done-btn" onclick={onClose}>閉じる</button>
        </div>
    </div>
</div>

<style>
    .card-field-overlay {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        z-index: 200;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 48px;
    }

    .card-field-panel {
        background: var(--kanban-surface, #ffffff);
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        width: min(480px, 92vw);
        max-height: 75vh;
        display: flex;
        flex-direction: column;
        overflow: hidden;
    }

    .panel-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 14px 18px 12px;
        border-bottom: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        flex-shrink: 0;
    }

    .panel-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 700;
        color: var(--kanban-text-primary, #1e293b);
    }

    .close-btn {
        background: none;
        border: none;
        cursor: pointer;
        font-size: 1rem;
        color: var(--kanban-text-muted, #94a3b8);
        padding: 2px 6px;
        border-radius: 4px;
        line-height: 1;
    }

    .close-btn:hover {
        background: var(--kanban-btn-hover-bg, #f1f5f9);
        color: var(--kanban-text-primary, #1e293b);
    }

    .panel-hint {
        margin: 8px 18px 0;
        font-size: 0.76rem;
        color: var(--kanban-text-muted, #94a3b8);
        flex-shrink: 0;
    }

    .field-list {
        overflow-y: auto;
        flex: 1;
        padding: 8px 12px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        user-select: none;
    }

    .drop-indicator {
        height: 2px;
        background: var(--kanban-accent, #3b82f6);
        border-radius: 1px;
        margin: 1px 0;
    }

    .field-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 6px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: var(--kanban-toolbar-bg, #f8fafc);
        transition: opacity 0.15s;
    }

    .field-item:hover {
        border-color: var(--kanban-toolbar-border, #e2e8f0);
    }

    .field-item.is-dragging {
        opacity: 0.4;
        border-color: var(--kanban-accent, #3b82f6);
    }

    .field-item.is-off {
        opacity: 0.55;
    }

    .drag-handle {
        background: none;
        border: none;
        cursor: grab;
        color: var(--kanban-text-muted, #94a3b8);
        font-size: 1rem;
        padding: 0 2px;
        flex-shrink: 0;
        touch-action: none;
        line-height: 1;
    }

    .drag-handle:active {
        cursor: grabbing;
    }

    .drag-handle-placeholder {
        display: inline-block;
        width: 22px;
        flex-shrink: 0;
    }

    .field-label {
        flex: 1;
        min-width: 0;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--kanban-text-primary, #1e293b);
    }

    .field-key {
        font-size: 0.72rem;
        font-family: monospace;
        color: var(--kanban-text-muted, #94a3b8);
        flex-shrink: 0;
    }

    .visibility-btn {
        flex-shrink: 0;
        padding: 3px 10px;
        border-radius: 10px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        font-size: 0.72rem;
        font-weight: 600;
        cursor: pointer;
        background: var(--kanban-accent, #3b82f6);
        color: #ffffff;
        white-space: nowrap;
        transition: background 0.15s;
    }

    .visibility-btn.is-off {
        background: var(--kanban-btn-bg, #f1f5f9);
        color: var(--kanban-text-muted, #94a3b8);
    }

    .panel-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        padding: 12px 18px;
        border-top: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        flex-shrink: 0;
    }

    .done-btn {
        padding: 6px 20px;
        border-radius: 6px;
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        background: var(--kanban-btn-bg, #f1f5f9);
        color: var(--kanban-text-primary, #1e293b);
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s;
    }

    .done-btn:hover {
        background: var(--kanban-btn-hover-bg, #e2e8f0);
    }
</style>
