import { test, expect } from '@playwright/test';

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
    await page.mouse.move(endX, endY, { steps: 5 });
    await page.mouse.up();
    // flip アニメーション完了を待機
    await page.waitForTimeout(200);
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

        // 未完了: agm-004, agm-005
        await expect(todoLane.locator('[data-card-id="agm-004"]')).toBeVisible();
        await expect(todoLane.locator('[data-card-id="agm-005"]')).toBeVisible();

        // 進行中: agm-002, agm-003
        await expect(wipLane.locator('[data-card-id="agm-002"]')).toBeVisible();
        await expect(wipLane.locator('[data-card-id="agm-003"]')).toBeVisible();

        // レビュー: agm-007
        await expect(reviewLane.locator('[data-card-id="agm-007"]')).toBeVisible();

        // 完了: agm-001
        await expect(doneLane.locator('[data-card-id="agm-001"]')).toBeVisible();
    });

    test('DnD: カードを未完了→進行中に移動すると更新ルールが適用される', async ({ page }) => {
        await dragCardToLane(
            page,
            '[data-lane-id="todo"] [data-card-id="agm-004"]',
            '[data-lane-id="wip"] .kanban-lane-body'
        );

        // カードが進行中レーンに移動
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="agm-004"]')).toBeVisible({ timeout: 5000 });
        // 未完了レーンからは消える
        await expect(page.locator('[data-lane-id="todo"] [data-card-id="agm-004"]')).not.toBeVisible();
    });

    test('DnD: 進行中→確認待ちに移動すると試行回数がインクリメントされる', async ({ page }) => {
        // mv-004は進行中、試行回数:1
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="mv-004"]').locator('text=試行: 1')).toBeVisible();

        await dragCardToLane(
            page,
            '[data-lane-id="wip"] [data-card-id="mv-004"]',
            '[data-lane-id="review"] .kanban-lane-body'
        );

        // 確認待ちに移動後、試行回数が2になる
        const movedCard = page.locator('[data-lane-id="review"] [data-card-id="mv-004"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(movedCard.locator('text=試行: 2')).toBeVisible();
    });

    test('DnD: 確認待ち→未着手に移動するとタグが削除される', async ({ page }) => {
        // agm-007は確認待ち、一度見てもらったタグ有り
        await expect(page.locator('[data-lane-id="review"] [data-card-id="agm-007"]').locator('text=#一度見てもらった')).toBeVisible();

        await dragCardToLane(
            page,
            '[data-lane-id="review"] [data-card-id="agm-007"]',
            '[data-lane-id="todo"] .kanban-lane-body'
        );

        const movedCard = page.locator('[data-lane-id="todo"] [data-card-id="agm-007"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(movedCard.locator('text=#一度見てもらった')).not.toBeVisible();
    });

    test('フィルタUI: フィルタボタンが表示される', async ({ page }) => {
        await expect(page.locator('button:has-text("フィルタ")')).toBeVisible();
    });

});

// ── グループモード: ヘッダー/レーンアライメント ──────────────────────────────

/** グループ内の各ヘッダーセルと対応するレーン要素の left・width が一致するか検証 */
async function assertLaneHeaderAlignment(
    page: import('@playwright/test').Page,
    tolerancePx = 1
) {
    const groups = await page.locator('.kanban-group').all();
    expect(groups.length, 'グループが1件以上表示される').toBeGreaterThan(0);

    for (const group of groups) {
        // グループが折り畳まれていたらスキップ
        const isCollapsed = await group.getAttribute('class').then(c => c?.includes('collapsed') ?? false);
        if (isCollapsed) continue;

        const headerCells = await group.locator('[data-header-lane-id]').all();
        const laneEls    = await group.locator('.kanban-group-lanes > [data-lane-id]').all();

        expect(headerCells.length, 'ヘッダーセル数 = レーン数').toEqual(laneEls.length);

        for (let i = 0; i < headerCells.length; i++) {
            const hBox = await headerCells[i].boundingBox();
            const lBox = await laneEls[i].boundingBox();

            if (!hBox || !lBox) throw new Error(`boundingBox が取得できない (index=${i})`);

            expect(
                Math.abs(hBox.x - lBox.x),
                `レーン[${i}] 水平位置: header.x=${hBox.x.toFixed(1)} lane.x=${lBox.x.toFixed(1)}`
            ).toBeLessThanOrEqual(tolerancePx);

            expect(
                Math.abs(hBox.width - lBox.width),
                `レーン[${i}] 幅: header.width=${hBox.width.toFixed(1)} lane.width=${lBox.width.toFixed(1)}`
            ).toBeLessThanOrEqual(tolerancePx);
        }
    }
}

test.describe('グループモード: レーンヘッダー/ボディ アライメント', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();

        // グルーピングを「優先度」に設定してグループモードへ移行
        await page.selectOption('#kanban-groupby-select', '優先度');
        // グループヘッダーが表示されるまで待機
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();
        // ResizeObserver の非同期計測が安定するまで待機
        await page.waitForTimeout(150);
    });

    test('初期表示: ヘッダーセルとレーンの水平位置・幅が一致する', async ({ page }) => {
        await assertLaneHeaderAlignment(page);
    });

    test('スクロールモード切り替え後: ヘッダーセルとレーンの位置が一致する', async ({ page }) => {
        // 設定パネルを開いて横スクロールを「全体」→「個別」に切り替え
        await page.click('button[title="ボード設定"]');
        await page.click('button:has-text("全体")');
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);

        // 「個別」→「全体」に戻す
        await page.click('button:has-text("個別")');
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);
    });

    test('ビューポートリサイズ後: ヘッダーセルとレーンの位置が一致する', async ({ page }) => {
        // 幅を狭める
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);

        // 元の幅に戻す
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);
    });

    test('グループ折り畳み→展開後: ヘッダーセルとレーンの位置が一致する', async ({ page }) => {
        // 最初のグループを折り畳む
        await page.locator('.kanban-group-header').first().click();
        await page.waitForTimeout(50);

        // 展開する
        await page.locator('.kanban-group-header').first().click();
        await page.waitForTimeout(150); // ResizeObserver 計測待ち

        await assertLaneHeaderAlignment(page);
    });
});
