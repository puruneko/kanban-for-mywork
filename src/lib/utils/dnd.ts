export type LaneRegistration = {
    laneId: string;           // 実際のレーン ID（hitTest 結果・commitDrop で使用）
    groupId: string | undefined;
    hitEl: HTMLElement;       // .kanban-lane — hit-test 対象（ヘッダー含む全体）
    bodyEl: HTMLElement;      // .kanban-lane-body — 挿入インデックス計算用
};

export type HitTestResult = {
    laneId: string;
    groupId: string | undefined;
    insertIndex: number;
};

export function findInsertIndex(laneBodyEl: HTMLElement, clientY: number): number {
    // data-lane-item はレーン直下の各アイテムラッパーにのみ付与（生成グループは除く）。
    // data-card-id は KanbanCardGroup 内のコンパクトカードにも付くため使用不可。
    const items = Array.from(laneBodyEl.querySelectorAll('[data-lane-item]')) as HTMLElement[];
    for (let i = 0; i < items.length; i++) {
        const rect = items[i].getBoundingClientRect();
        if (clientY < rect.top + rect.height / 2) return i;
    }
    return items.length;
}

export function findTargetLane(
    registry: Map<string, LaneRegistration>,
    clientX: number,
    clientY: number,
    sourceGroupId: string | undefined,
    allowCrossGroupMove: boolean
): HitTestResult | null {
    for (const [_key, { laneId, groupId, hitEl, bodyEl }] of registry) {
        if (!allowCrossGroupMove && groupId !== sourceGroupId) continue;
        const rect = hitEl.getBoundingClientRect();
        if (
            clientX >= rect.left &&
            clientX <= rect.right &&
            clientY >= rect.top &&
            clientY <= rect.bottom
        ) {
            return { laneId, groupId, insertIndex: findInsertIndex(bodyEl, clientY) };
        }
    }
    return null;
}

export function createGhost(
    cardEl: HTMLElement,
    boardEl: HTMLElement,
    clientX: number,
    clientY: number
): { ghostEl: HTMLElement; offsetX: number; offsetY: number } {
    const boardRect = boardEl.getBoundingClientRect();
    const cardRect = cardEl.getBoundingClientRect();
    const offsetX = clientX - cardRect.left;
    const offsetY = clientY - cardRect.top;

    const ghost = cardEl.cloneNode(true) as HTMLElement;
    ghost.style.cssText = [
        'position: absolute',
        'pointer-events: none',
        'opacity: 0.85',
        'box-shadow: 0 8px 24px rgba(0,0,0,0.18)',
        `width: ${cardRect.width}px`,
        'z-index: 1000',
        `left: ${cardRect.left - boardRect.left}px`,
        `top: ${cardRect.top - boardRect.top}px`,
        'margin: 0',
        'transition: none',
    ].join(';');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.setAttribute('data-dnd-ghost', 'true');
    boardEl.appendChild(ghost);
    return { ghostEl: ghost, offsetX, offsetY };
}

export function moveGhost(
    ghostEl: HTMLElement,
    boardEl: HTMLElement,
    clientX: number,
    clientY: number,
    offsetX: number,
    offsetY: number
): void {
    const boardRect = boardEl.getBoundingClientRect();
    ghostEl.style.left = `${clientX - boardRect.left - offsetX}px`;
    ghostEl.style.top = `${clientY - boardRect.top - offsetY}px`;
}

export function destroyGhost(ghostEl: HTMLElement): void {
    ghostEl.remove();
}
