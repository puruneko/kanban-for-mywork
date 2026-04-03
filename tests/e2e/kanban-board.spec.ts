import { test, expect } from '@playwright/test';

// svelte-dnd-action はポインターイベントを使うため、mouse APIで操作する
async function dragCardToLane(
    page: import('@playwright/test').Page,
    cardSelector: string,
    targetSelector: string
) {
    const card = page.locator(cardSelector);
    const target = page.locator(targetSelector);

    const cardBox = await card.boundingBox();
    const targetBox = await target.boundingBox();

    if (!cardBox || !targetBox) throw new Error('Element not found for DnD');

    const startX = cardBox.x + cardBox.width / 2;
    const startY = cardBox.y + cardBox.height / 2;
    const endX = targetBox.x + targetBox.width / 2;
    const endY = targetBox.y + targetBox.height / 2;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.waitForTimeout(100);
    // ゆっくり移動してsvelte-dnd-actionのconsiderイベントを発火させる
    await page.mouse.move(startX + 5, startY + 5, { steps: 5 });
    await page.mouse.move(endX, endY, { steps: 20 });
    await page.waitForTimeout(100);
    await page.mouse.up();
    await page.waitForTimeout(300);
}

test.describe('KanbanBoard', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        // ボードが完全に表示されるまで待機
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
    });

    test('ボード初期表示: 4レーンが表示される', async ({ page }) => {
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
        await expect(page.locator('[data-lane-id="wip"]')).toBeVisible();
        await expect(page.locator('[data-lane-id="review"]')).toBeVisible();
        await expect(page.locator('[data-lane-id="done"]')).toBeVisible();
    });

    test('ボード初期表示: 各レーンに正しいカードが配分される', async ({ page }) => {
        const todoLane = page.locator('[data-lane-id="todo"]');
        const wipLane = page.locator('[data-lane-id="wip"]');
        const reviewLane = page.locator('[data-lane-id="review"]');
        const doneLane = page.locator('[data-lane-id="done"]');

        // 未完了: task-001, task-002
        await expect(todoLane.locator('[data-card-id="task-001"]')).toBeVisible();
        await expect(todoLane.locator('[data-card-id="task-002"]')).toBeVisible();

        // 進行中: task-003, task-004
        await expect(wipLane.locator('[data-card-id="task-003"]')).toBeVisible();
        await expect(wipLane.locator('[data-card-id="task-004"]')).toBeVisible();

        // レビュー: task-005, task-006
        await expect(reviewLane.locator('[data-card-id="task-005"]')).toBeVisible();
        await expect(reviewLane.locator('[data-card-id="task-006"]')).toBeVisible();

        // 完了: task-007
        await expect(doneLane.locator('[data-card-id="task-007"]')).toBeVisible();
    });

    test('DnD: カードを未完了→進行中に移動すると更新ルールが適用される', async ({ page }) => {
        const targetLane = page.locator('[data-lane-id="wip"] .kanban-lane-body');

        await dragCardToLane(
            page,
            '[data-lane-id="todo"] [data-card-id="task-001"]',
            '[data-lane-id="wip"] .kanban-lane-body'
        );

        // カードが進行中レーンに移動
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="task-001"]')).toBeVisible({ timeout: 5000 });
        // 未完了レーンからは消える
        await expect(page.locator('[data-lane-id="todo"] [data-card-id="task-001"]')).not.toBeVisible();
    });

    test('DnD: 進行中→レビューに移動すると試行回数がインクリメントされる', async ({ page }) => {
        // task-003は進行中、試行回数:1
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="task-003"]').locator('text=試行: 1')).toBeVisible();

        await dragCardToLane(
            page,
            '[data-lane-id="wip"] [data-card-id="task-003"]',
            '[data-lane-id="review"] .kanban-lane-body'
        );

        // レビューに移動後、試行回数が2になる
        const movedCard = page.locator('[data-lane-id="review"] [data-card-id="task-003"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(movedCard.locator('text=試行: 2')).toBeVisible();
    });

    test('DnD: レビュー→未完了に移動するとタグが削除される', async ({ page }) => {
        // task-005はレビュー、タグ有り
        await expect(page.locator('[data-lane-id="review"] [data-card-id="task-005"]').locator('text=#一度見てもらった')).toBeVisible();

        await dragCardToLane(
            page,
            '[data-lane-id="review"] [data-card-id="task-005"]',
            '[data-lane-id="todo"] .kanban-lane-body'
        );

        const movedCard = page.locator('[data-lane-id="todo"] [data-card-id="task-005"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(movedCard.locator('text=#一度見てもらった')).not.toBeVisible();
    });

    test('フィルタUI: フィルタボタンが表示される', async ({ page }) => {
        await expect(page.locator('button:has-text("フィルタ")')).toBeVisible();
    });

    test('レーン定義UI: 各レーンに設定ボタンが表示される', async ({ page }) => {
        await expect(page.locator('.lane-def-toggle').first()).toBeVisible();
    });

    test('レーン定義UI: ボタンクリックでフィルタ/ルール編集パネルが開く', async ({ page }) => {
        await page.locator('.lane-def-toggle').first().click();
        await expect(page.locator('.lane-def-panel')).toBeVisible();
    });
});
