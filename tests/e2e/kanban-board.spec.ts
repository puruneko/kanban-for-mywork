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

    test('ボード初期表示: 3レーンが表示される', async ({ page }) => {
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
        await expect(page.locator('[data-lane-id="wip"]')).toBeVisible();
        await expect(page.locator('[data-lane-id="done"]')).toBeVisible();
    });

    test('ボード初期表示: 各レーンに正しいカードが配分される', async ({ page }) => {
        const todoLane = page.locator('[data-lane-id="todo"]');
        const wipLane = page.locator('[data-lane-id="wip"]');
        const doneLane = page.locator('[data-lane-id="done"]');

        // 未着手: des-001, fe-001
        await expect(todoLane.locator('[data-card-id="des-001"]')).toBeVisible();
        await expect(todoLane.locator('[data-card-id="fe-001"]')).toBeVisible();

        // 進行中: req-001, be-001
        await expect(wipLane.locator('[data-card-id="req-001"]')).toBeVisible();
        await expect(wipLane.locator('[data-card-id="be-001"]')).toBeVisible();

        // 完了: req-001-a, ops-001
        await expect(doneLane.locator('[data-card-id="req-001-a"]')).toBeVisible();
        await expect(doneLane.locator('[data-card-id="ops-001"]')).toBeVisible();
    });

    test('DnD: カードを未着手→進行中に移動すると更新ルールが適用される', async ({ page }) => {
        await dragCardToLane(
            page,
            '[data-lane-id="todo"] [data-card-id="des-001"]',
            '[data-lane-id="wip"] .kanban-lane-body'
        );

        // カードが進行中レーンに移動
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="des-001"]')).toBeVisible({ timeout: 5000 });
        // 未着手レーンからは消える
        await expect(page.locator('[data-lane-id="todo"] [data-card-id="des-001"]')).not.toBeVisible();
    });

    test('DnD: 進行中→完了に移動すると更新ルールが適用される', async ({ page }) => {
        await dragCardToLane(
            page,
            '[data-lane-id="wip"] [data-card-id="be-001"]',
            '[data-lane-id="done"] .kanban-lane-body'
        );

        const movedCard = page.locator('[data-lane-id="done"] [data-card-id="be-001"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(page.locator('[data-lane-id="wip"] [data-card-id="be-001"]')).not.toBeVisible();
    });

    test('DnD: 完了→未着手に移動すると更新ルールが適用される', async ({ page }) => {
        await dragCardToLane(
            page,
            '[data-lane-id="done"] [data-card-id="ops-001"]',
            '[data-lane-id="todo"] .kanban-lane-body'
        );

        const movedCard = page.locator('[data-lane-id="todo"] [data-card-id="ops-001"]');
        await expect(movedCard).toBeVisible({ timeout: 5000 });
        await expect(page.locator('[data-lane-id="done"] [data-card-id="ops-001"]')).not.toBeVisible();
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

// ── 外部スタイル汚染からのレイアウト隔離 ──────────────────────────────────────

test.describe('外部スタイル汚染からのレイアウト隔離', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();

        await page.selectOption('#kanban-groupby-select', '担当者');
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();
        await page.waitForTimeout(150);
    });

    test('外部 * セレクタによる box-sizing・line-height 汚染下でもヘッダーアライメントが維持される', async ({ page }) => {
        await page.addStyleTag({
            content: '* { box-sizing: content-box; line-height: 2.0; }'
        });
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);
    });

    test('外部 div セレクタによるマージン汚染下でもヘッダーアライメントが維持される', async ({ page }) => {
        await page.addStyleTag({
            content: 'div { margin: 8px; }'
        });
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);
    });

    test('外部 font-size 変更下でもヘッダーアライメントが維持される', async ({ page }) => {
        await page.addStyleTag({
            content: '* { font-size: 20px; }'
        });
        await page.waitForTimeout(150);

        await assertLaneHeaderAlignment(page);
    });
});

// ── sticky 挙動確認 ──────────────────────────────────────────────────────────

/** レーンヘッダーバーがグループヘッダーの直下に sticky されているか検証 */
async function assertStickyHeaderBarPosition(
    page: import('@playwright/test').Page,
    tolerancePx = 2
) {
    const groups = await page.locator('.kanban-group').all();
    expect(groups.length, 'グループが1件以上表示される').toBeGreaterThan(0);

    for (const group of groups) {
        const isCollapsed = await group.getAttribute('class').then(c => c?.includes('collapsed') ?? false);
        if (isCollapsed) continue;

        const headerBar = group.locator('.kanban-lane-headers-bar').first();
        const isVisible = await headerBar.isVisible();
        if (!isVisible) continue;

        const groupHeaderBox = await group.locator('.kanban-group-header').first().boundingBox();
        const headerBarBox = await headerBar.boundingBox();

        if (!groupHeaderBox || !headerBarBox) continue;

        // レーンヘッダーバーの上端がグループヘッダーの下端と一致するか
        // (sticky 固定時もスクロール前もこの関係が成立するはず)
        const gap = headerBarBox.y - (groupHeaderBox.y + groupHeaderBox.height);
        expect(
            Math.abs(gap),
            `グループヘッダー下端とレーンヘッダーバー上端の隙間: ${gap.toFixed(1)}px`
        ).toBeLessThanOrEqual(tolerancePx);
    }
}

test.describe('統合スクロール + fit モード: sticky 挙動確認', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();

        await page.selectOption('#kanban-groupby-select', '担当者');
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();
        await page.waitForTimeout(150);
    });

    test('初期表示: グループヘッダー直下にレーンヘッダーバーが隙間なく表示される', async ({ page }) => {
        await assertStickyHeaderBarPosition(page);
    });

    test('外部スタイル汚染下でもグループヘッダーとレーンヘッダーバーの位置関係が維持される', async ({ page }) => {
        await page.addStyleTag({
            content: '* { box-sizing: content-box; line-height: 2.0; } div { margin: 0; padding: 0; }'
        });
        await page.waitForTimeout(150);

        await assertStickyHeaderBarPosition(page);
    });

    test('個別スクロールモード切り替え後もグループヘッダー直下にレーンヘッダーバーが表示される', async ({ page }) => {
        await page.click('button[title="ボード設定"]');
        await page.click('button:has-text("全体")');
        await page.waitForTimeout(150);

        await assertStickyHeaderBarPosition(page);
    });

    test('group-scroll レイアウト切り替え後もグループヘッダー直下にレーンヘッダーバーが表示される', async ({ page }) => {
        await page.click('button[title="ボード設定"]');
        await page.click('button:has-text("フィット")');
        await page.waitForTimeout(150);

        await assertStickyHeaderBarPosition(page);
    });
});

// ── sticky 挙動: 高さ制約あり（デモ標準: demo-board が overflow: auto でスクロール） ─────

test.describe('統合スクロール: 高さ制約ありでの sticky 挙動', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
        await page.selectOption('#kanban-groupby-select', '担当者');
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();
        await page.waitForTimeout(150);
    });

    test('グループヘッダーとレーンヘッダーバーが単一 sticky コンテナ内に存在する', async ({ page }) => {
        const stickyHeader = page.locator('.kanban-group-sticky-header').first();
        await expect(stickyHeader).toBeVisible();

        const groupHeader = stickyHeader.locator('.kanban-group-header');
        await expect(groupHeader).toBeVisible();

        const laneHeadersBar = stickyHeader.locator('.kanban-lane-headers-bar');
        await expect(laneHeadersBar).toBeVisible();
    });

    test('スクロール後もグループヘッダーが kanban-group-mode 上部に固定される', async ({ page }) => {
        // kanban-group-mode が内部スクロールコンテナ（overflow: auto）
        const groupModeHandle = await page.evaluateHandle(() =>
            document.querySelector('.kanban-group-mode')
        );
        await page.evaluate((el) => { (el as HTMLElement).scrollTop = 100; }, groupModeHandle);
        await page.waitForTimeout(100);

        const stickyHeader = page.locator('.kanban-group-sticky-header').first();
        const box = await stickyHeader.boundingBox();
        expect(box).not.toBeNull();

        // スクロール後、sticky ヘッダーの top は kanban-group-mode の visible top に一致する
        const groupModeBox = await page.locator('.kanban-group-mode').boundingBox();
        expect(groupModeBox).not.toBeNull();
        const gap = box!.y - groupModeBox!.y;
        expect(Math.abs(gap), `スクロール後の sticky ヘッダー位置ズレ: ${gap.toFixed(1)}px`).toBeLessThanOrEqual(4);
    });
});

// ── sticky 挙動: 高さ制約なし（外部アプリ想定: ページスクロール） ─────────────────────

test.describe('統合スクロール: 高さ制約なし（ページスクロール）での sticky 挙動', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();

        // 外部アプリの高さ制約なし環境を模擬: demo-app の高さ制約と overflow を除去
        await page.addStyleTag({
            content: `
                .demo-app { height: auto !important; overflow: visible !important; }
                .demo-board { overflow: visible !important; height: auto !important; }
            `
        });

        await page.selectOption('#kanban-groupby-select', '担当者');
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();
        await page.waitForTimeout(150);
    });

    test('グループヘッダーとレーンヘッダーバーが単一 sticky コンテナ内に存在する', async ({ page }) => {
        const stickyHeader = page.locator('.kanban-group-sticky-header').first();
        await expect(stickyHeader).toBeVisible();

        const laneHeadersBar = stickyHeader.locator('.kanban-lane-headers-bar');
        await expect(laneHeadersBar).toBeVisible();
    });

    test('高さ制約なし環境でグループヘッダーとレーンヘッダーバーが正しく隣接する（レイアウト崩れなし）', async ({ page }) => {
        // 高さ制約なし環境でも、グループヘッダーとレーンヘッダーバーが隙間なく隣接していること
        // （overflow コンテナの高さが 0 になってもオフセットズレによるレイアウト崩れが起きないこと）
        await assertStickyHeaderBarPosition(page);
    });

    test('外部スタイル汚染下でもヘッダーアライメントが維持される', async ({ page }) => {
        await page.addStyleTag({
            content: '* { box-sizing: content-box; line-height: 2.0; } div { margin: 4px; }'
        });
        await page.waitForTimeout(150);
        await assertLaneHeaderAlignment(page);
    });
});

// ── 個別スクロールモードでの sticky 挙動 ──────────────────────────────────────────────

test.describe('個別スクロール: sticky 挙動確認', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
        await page.selectOption('#kanban-groupby-select', '担当者');
        await expect(page.locator('.kanban-group-header').first()).toBeVisible();

        // 個別スクロールモードへ切り替え
        await page.click('button[title="ボード設定"]');
        await page.click('button:has-text("全体")');
        await page.waitForTimeout(150);
    });

    test('個別モードではグループヘッダーが kanban-group の直接子として sticky になる', async ({ page }) => {
        // 個別モードでは .kanban-group-sticky-header は存在しない
        const stickyContainers = page.locator('.kanban-group-sticky-header');
        await expect(stickyContainers).toHaveCount(0);

        // グループヘッダーは直接 sticky になる
        const groupHeader = page.locator('.kanban-group > .kanban-group-header').first();
        await expect(groupHeader).toBeVisible();
    });

    test('個別モードでレーンヘッダーバーとレーン本体の横スクロール整列が維持される', async ({ page }) => {
        await assertLaneHeaderAlignment(page);
    });
});

// ── カード description ツールチップ ──────────────────────────────────────────

test.describe('カード description ツールチップ', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
    });

    test('description を持つカードにホバーすると指定時間後にツールチップが表示される', async ({ page }) => {
        // req-001 は description を持つ（進行中レーン）
        const card = page.locator('[data-card-id="req-001"]');
        await expect(card).toBeVisible();

        // ホバー開始（デフォルト 600ms 待ち）
        await card.hover();
        // ツールチップはまだ非表示のはず
        await expect(page.locator('[role="tooltip"]')).not.toBeVisible();

        // 遅延後にツールチップが出現する（700ms 待つ）
        await page.waitForTimeout(700);
        const tooltip = page.locator('[role="tooltip"]');
        await expect(tooltip).toBeVisible();
    });

    test('ツールチップには description の内容が表示される', async ({ page }) => {
        const card = page.locator('[data-card-id="req-001"]');
        await card.hover();
        await page.waitForTimeout(700);

        const tooltip = page.locator('[role="tooltip"]');
        await expect(tooltip).toBeVisible();
        await expect(tooltip).toContainText('6月30日までに企画部レビューへ提出する');
    });

    test('ホバーを離すとツールチップが消える', async ({ page }) => {
        const card = page.locator('[data-card-id="req-001"]');
        await card.hover();
        await page.waitForTimeout(700);
        await expect(page.locator('[role="tooltip"]')).toBeVisible();

        // カードからマウスを離す
        await page.mouse.move(0, 0);
        await expect(page.locator('[role="tooltip"]')).not.toBeVisible();
    });

    test('description を持たないカードにホバーしてもツールチップは表示されない', async ({ page }) => {
        // des-001 は description なし
        const card = page.locator('[data-card-id="des-001"]');
        await expect(card).toBeVisible();

        await card.hover();
        await page.waitForTimeout(700);
        await expect(page.locator('[role="tooltip"]')).not.toBeVisible();
    });

    test('ツールチップは position fixed で他のカードのクリック領域を阻害しない（pointer-events: none）', async ({ page }) => {
        const card = page.locator('[data-card-id="req-001"]');
        await card.hover();
        await page.waitForTimeout(700);
        await expect(page.locator('[role="tooltip"]')).toBeVisible();

        // ツールチップの CSS pointer-events が none であることを確認
        const pointerEvents = await page.locator('[role="tooltip"]').evaluate(
            el => window.getComputedStyle(el).pointerEvents
        );
        expect(pointerEvents).toBe('none');
    });
});

// ── グループモード: レーンヘッダー/ボディ アライメント ────────────────────────────

test.describe('グループモード: レーンヘッダー/ボディ アライメント', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();

        // グルーピングを「担当者」に設定してグループモードへ移行
        await page.selectOption('#kanban-groupby-select', '担当者');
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

// ── カードグループ表示 ────────────────────────────────────────────────────────

test.describe('カードグループ表示', () => {
    test.beforeEach(async ({ page }) => {
        await page.goto('/');
        await expect(page.locator('[data-lane-id="todo"]')).toBeVisible();
    });

    // req-001（子: req-001-a/-b/-c）は cardGroupDisplay ON で常にカードグループとして表示される。
    // req-001-a はさらに子（req-001-a-i/-ii）を持つため、group 内の compact 表示で展開ボタンを持つ。

    test('カードグループ表示 OFF のとき展開ボタンが表示されない', async ({ page }) => {
        const expandBtn = page.locator('[data-card-id="req-001-a"] .kanban-card-expand');
        await expect(expandBtn).not.toBeVisible();
    });

    test('カードグループ表示 ON にすると子カードを持つ子カードに展開ボタンが表示される', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        const rootGroup = page.locator('[data-card-group-id="req-001"]');
        await expect(rootGroup).toBeVisible();
        const expandBtn = rootGroup.locator('[data-card-id="req-001-a"] .kanban-card-expand');
        await expect(expandBtn).toBeVisible();
    });

    test('展開ボタンを押すとカードグループが表示される', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        const rootGroup = page.locator('[data-card-group-id="req-001"]');
        await expect(rootGroup).toBeVisible();
        await rootGroup.locator('[data-card-id="req-001-a"] .kanban-card-expand').click();
        await page.waitForTimeout(100);
        const subGroup = page.locator('[data-card-group-id="req-001-a"]');
        await expect(subGroup).toBeVisible();
        await expect(subGroup.locator('[data-card-id="req-001-a-i"]')).toBeVisible();
        await expect(subGroup.locator('[data-card-id="req-001-a-ii"]')).toBeVisible();
    });

    test('集約ボタン（×）を押すとカードグループが消える', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        const rootGroup = page.locator('[data-card-group-id="req-001"]');
        await rootGroup.locator('[data-card-id="req-001-a"] .kanban-card-expand').click();
        await page.waitForTimeout(100);
        const subGroup = page.locator('[data-card-group-id="req-001-a"]');
        await expect(subGroup).toBeVisible();
        await subGroup.locator('.kanban-card-group-close').click();
        await page.waitForTimeout(100);
        await expect(subGroup).not.toBeVisible();
    });

    test('全展開ボタンを押すとサブカードを持つ全カードが展開される', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        await page.locator('button:has-text("全展開")').click();
        await page.waitForTimeout(100);
        // req-001-a はさらに子を持つため、全展開で生成カードグループとして現れる
        await expect(page.locator('[data-card-group-id="req-001-a"]')).toBeVisible();
    });

    test('全集約ボタンを押すとすべて集約される', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        await page.locator('button:has-text("全展開")').click();
        await page.waitForTimeout(100);
        await expect(page.locator('[data-card-group-id="req-001-a"]')).toBeVisible();
        await page.locator('button:has-text("全集約")').click();
        await page.waitForTimeout(100);
        await expect(page.locator('[data-card-group-id="req-001-a"]')).not.toBeVisible();
    });

    test('DnD: カードグループを掴んでレーン間に移動できる', async ({ page }) => {
        await page.locator('label:has-text("カードグループ") input[type="checkbox"]').check();
        await page.waitForTimeout(100);
        const cardGroup = page.locator('[data-lane-id="wip"] [data-card-group-id="req-001"]');
        await expect(cardGroup).toBeVisible();

        await dragCardToLane(
            page,
            '[data-lane-id="wip"] [data-card-group-id="req-001"]',
            '[data-lane-id="done"] .kanban-lane-body'
        );

        await expect(page.locator('[data-lane-id="done"] [data-card-group-id="req-001"]')).toBeVisible({ timeout: 5000 });
        await expect(page.locator('[data-lane-id="wip"] [data-card-group-id="req-001"]')).not.toBeVisible();
    });
});
