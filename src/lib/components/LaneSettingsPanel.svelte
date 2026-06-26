<script lang="ts">
    import type { LaneDefinition } from '../models/lane.js';
    import type { FilterGroup } from '../models/filter.js';

    type Props = {
        lanes: LaneDefinition[];
        onChange: (lanes: LaneDefinition[]) => void;
        onClose: () => void;
    };

    const { lanes, onChange, onClose }: Props = $props();

    // ローカル編集用コピー（表示順でソート済み）
    let localLanes = $state([...lanes].sort((a, b) => a.order - b.order));

    // ---- レーン操作 ----

    function addLane() {
        const maxOrder = localLanes.reduce((m, l) => Math.max(m, l.order), 0);
        const newLane: LaneDefinition = {
            id: `lane-${Date.now()}`,
            title: '新しいレーン',
            // OR + 条件なし = 何もマッチしない（空レーン）
            filter: { logic: 'or', conditions: [] } satisfies FilterGroup,
            updateRules: [],
            order: maxOrder + 1,
            visible: true,
        };
        localLanes = [...localLanes, newLane];
        onChange(localLanes);
    }

    function deleteLane(id: string) {
        localLanes = localLanes
            .filter(l => l.id !== id)
            .map((l, i) => ({ ...l, order: i + 1 }));
        onChange(localLanes);
    }

    function toggleVisible(id: string) {
        localLanes = localLanes.map(l =>
            l.id === id ? { ...l, visible: !(l.visible ?? true) } : l
        );
        onChange(localLanes);
    }

    function commitTitleEdit(id: string, title: string) {
        localLanes = localLanes.map(l => l.id === id ? { ...l, title } : l);
        onChange(localLanes);
    }

    // ---- 並べ替え DnD ----
    let listEl: HTMLElement | null = $state(null);
    let dragIndex = $state<number | null>(null);
    let dragLaneId = $state<string | null>(null);
    let overIndex = $state<number | null>(null);

    function handleDragHandleDown(e: PointerEvent, index: number, id: string) {
        e.preventDefault();
        listEl?.setPointerCapture(e.pointerId);
        dragIndex = index;
        dragLaneId = id;
        overIndex = index;
    }

    function handleListPointerMove(e: PointerEvent) {
        if (dragIndex === null || !listEl) return;
        const items = listEl.querySelectorAll<HTMLElement>('[data-lane-index]');
        for (let i = 0; i < items.length; i++) {
            const rect = items[i].getBoundingClientRect();
            if (e.clientY <= (rect.top + rect.bottom) / 2) {
                overIndex = i;
                return;
            }
        }
        overIndex = localLanes.length;
    }

    function handleListPointerUp() {
        if (dragIndex !== null && overIndex !== null) {
            // overIndex > dragIndex のとき、削除後にインデックスがずれるので補正
            const insertAt = overIndex > dragIndex ? overIndex - 1 : overIndex;
            if (insertAt !== dragIndex) {
                const result = [...localLanes];
                const [item] = result.splice(dragIndex, 1);
                result.splice(insertAt, 0, item);
                localLanes = result.map((l, i) => ({ ...l, order: i + 1 }));
                onChange(localLanes);
            }
        }
        dragIndex = null;
        dragLaneId = null;
        overIndex = null;
    }
</script>

<!-- オーバーレイ（ボード全体を覆う） -->
<div class="lane-settings-overlay" onclick={onClose} role="presentation">
    <!-- パネル本体（クリックが透過しないように止める） -->
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <div class="lane-settings-panel" onclick={(e) => e.stopPropagation()} role="dialog" aria-label="レーン設定">
        <div class="panel-header">
            <h2 class="panel-title">レーン設定</h2>
            <button class="close-btn" onclick={onClose} aria-label="閉じる">✕</button>
        </div>

        <div
            class="lane-list"
            bind:this={listEl}
            onpointermove={handleListPointerMove}
            onpointerup={handleListPointerUp}
            onpointercancel={handleListPointerUp}
        >
            {#each localLanes as lane, i (lane.id)}
                {#if overIndex === i && dragIndex !== null && dragIndex !== i}
                    <div class="drop-indicator"></div>
                {/if}
                <div
                    class="lane-item"
                    class:is-dragging={lane.id === dragLaneId}
                    class:is-hidden={lane.visible === false}
                    data-lane-index={i}
                >
                    <!-- 並べ替えハンドル -->
                    <button
                        class="drag-handle"
                        onpointerdown={(e) => handleDragHandleDown(e, i, lane.id)}
                        aria-label="ドラッグして並べ替え"
                        tabindex="-1"
                    >⠿</button>

                    <!-- タイトル編集 -->
                    <input
                        class="lane-title-input"
                        value={lane.title}
                        placeholder="レーン名"
                        onblur={(e) => commitTitleEdit(lane.id, e.currentTarget.value)}
                        onkeydown={(e) => {
                            if (e.key === 'Enter') {
                                commitTitleEdit(lane.id, e.currentTarget.value);
                                e.currentTarget.blur();
                            }
                        }}
                    />

                    <!-- 表示非表示トグル -->
                    <button
                        class="visibility-btn"
                        class:is-off={lane.visible === false}
                        onclick={() => toggleVisible(lane.id)}
                        aria-label={lane.visible !== false ? '非表示にする' : '表示する'}
                        title={lane.visible !== false ? '表示中' : '非表示'}
                    >
                        {lane.visible !== false ? '表示' : '非表示'}
                    </button>

                    <!-- 削除ボタン -->
                    <button
                        class="delete-btn"
                        onclick={() => deleteLane(lane.id)}
                        aria-label="レーンを削除"
                        title="削除"
                    >✕</button>
                </div>
            {/each}
            <!-- 末尾のドロップインジケータ -->
            {#if overIndex === localLanes.length && dragIndex !== null}
                <div class="drop-indicator"></div>
            {/if}
        </div>

        <div class="panel-footer">
            <button class="add-btn" onclick={addLane}>+ レーンを追加</button>
            <button class="done-btn" onclick={onClose}>閉じる</button>
        </div>
    </div>
</div>

<style>
    .lane-settings-overlay {
        position: absolute;
        inset: 0;
        background: rgba(0, 0, 0, 0.45);
        z-index: 200;
        display: flex;
        align-items: flex-start;
        justify-content: center;
        padding-top: 48px;
    }

    .lane-settings-panel {
        background: var(--kanban-surface, #ffffff);
        border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        border-radius: 10px;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
        width: min(520px, 92vw);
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

    .lane-list {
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

    .lane-item {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 6px;
        border-radius: 6px;
        border: 1px solid transparent;
        background: var(--kanban-toolbar-bg, #f8fafc);
        transition: opacity 0.15s;
    }

    .lane-item:hover {
        border-color: var(--kanban-toolbar-border, #e2e8f0);
    }

    .lane-item.is-dragging {
        opacity: 0.4;
        border-color: var(--kanban-accent, #3b82f6);
    }

    .lane-item.is-hidden {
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

    .lane-title-input {
        flex: 1;
        min-width: 0;
        border: 1px solid transparent;
        border-radius: 4px;
        background: transparent;
        padding: 4px 6px;
        font-size: 0.88rem;
        font-weight: 600;
        color: var(--kanban-text-primary, #1e293b);
    }

    .lane-title-input:focus {
        outline: none;
        border-color: var(--kanban-accent, #3b82f6);
        background: var(--kanban-filter-bg, #ffffff);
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

    .delete-btn {
        flex-shrink: 0;
        background: none;
        border: none;
        cursor: pointer;
        color: var(--kanban-text-muted, #94a3b8);
        font-size: 0.75rem;
        padding: 3px 6px;
        border-radius: 4px;
        line-height: 1;
    }

    .delete-btn:hover {
        background: var(--kanban-danger-bg, #fee2e2);
        color: var(--kanban-danger, #ef4444);
    }

    .panel-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 12px 18px;
        border-top: 1px solid var(--kanban-toolbar-border, #e2e8f0);
        flex-shrink: 0;
    }

    .add-btn {
        padding: 6px 14px;
        border-radius: 6px;
        border: 1px dashed var(--kanban-accent, #3b82f6);
        background: transparent;
        color: var(--kanban-accent, #3b82f6);
        font-size: 0.82rem;
        font-weight: 600;
        cursor: pointer;
        transition: background 0.15s;
    }

    .add-btn:hover {
        background: var(--kanban-filter-active-bg, #eff6ff);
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
