id: 0028
title: カードグループの DnD が埋め込み環境（Obsidian）でできない不具合の修正
status: closed
type: bug
priority: high
assignee: unassigned
created: 2026-07-01
updated: 2026-07-01
related_specs: [hierarchy-and-card-group.spec.md]
related_decisions: []
related_tasks: []

---

## 背景と目的（人間向け説明）

**なにが起きているか**:
このライブラリを外部アプリ（Obsidian 拡張機能）に埋め込むと、**カードグループ**（サブカードを持つカードを展開表示した `KanbanCardGroup`）のドラッグ＆ドロップができない。
ユーザー確認により、**デスクトップ＋マウス**環境で、**通常カード（サブカードなし）の DnD は成功する**が、カードグループだけ失敗する。

**なぜ直すか**:
カードグループもレーン間で移動できなければ、カードグループ表示（0023〜0027）の操作性が成立しないため。

**このIssueのゴール**:
Obsidian 埋め込み環境（デスクトップ＋マウス）で、カードグループを掴んでレーン間・レーン内にドラッグ移動できること。通常カードの DnD を壊さないこと。

**このIssueでやらないこと**:
DnD アーキテクチャの再設計（0011 で完了済み）。座標計算方式の変更。

---

## Status

closed

---

## Summary

`KanbanCard`（通常カード）と `KanbanCardGroup`（カードグループ）は DnD 開始の JS 経路が同一（両者とも `onpointerdown` で `dnd.startDrag(...)` を呼ぶ）。
差分は **CSS と DOM のみ**であり、この非対称性がカードグループ DnD を阻害している。
CSS 非対称性（`touch-action` / `user-select` / `preventDefault`）を解消して両者の挙動を揃える。
対応 spec: hierarchy-and-card-group.spec.md（カードグループ表示・DnD）。

---

## 依存関係

- 先行 Issue: [[0011-iframe-safe-dnd]]（ポインタイベントベース DnD の自前実装。ボード基準の座標計算・ボードでの `setPointerCapture`）。
- 先行 Issue: [[0024-card-group-rendering]]（`KanbanCardGroup` の描画）。
- 本 Issue はコードのみの修正。spec の BR 追加は不要（既存 DnD 仕様の埋め込み環境対応）。

---

## 原因分析（確定した非対称性）

`KanbanCard.svelte` と `KanbanCardGroup.svelte` の DnD 開始経路は同一:
- 通常カード: `src/lib/components/KanbanCard.svelte` の `handlePointerDown`（105-111 行）→ 非 compact の `.kanban-card` の `onpointerdown`（179 行）。
- カードグループ: `src/lib/components/KanbanCardGroup.svelte` の `handlePointerDown`（58-61 行）→ `.kanban-card-group` の `onpointerdown`（76 行）。

両者とも `dnd.startDrag(...)` を呼ぶ（`src/lib/context/dndContext.svelte.ts`）。したがって不具合の原因は JS ではなく次の CSS/DOM 非対称性:

| 項目 | 通常カード `.kanban-card` | カードグループ `.kanban-card-group` / 内部の compact 子カード |
|---|---|---|
| `touch-action` | `none`（`KanbanCard.svelte:235`） | グループ本体: **指定なし＝`auto`**。compact 子: **`auto`**（`KanbanCard.svelte:262`） |
| `user-select` | 実質 `none`（`touch-action: none` と併用） | グループ本体: `none`（`KanbanCardGroup.svelte:128`）。ただし compact 子が **`text`**（`KanbanCard.svelte:261`）で子領域を上書き |
| pointerdown 時の `e.preventDefault()` | なし | なし（※設定パネルの並べ替え DnD は `preventDefault` する: `LaneSettingsPanel.svelte:59`・`CardFieldSettingsPanel.svelte:54`） |

カードグループはボディの大半を compact 子カードが占め、ユーザーが実際に押すのはその compact 子であることが多い。compact 子は `user-select: text` ＋ `touch-action: auto` のため、ネイティブのテキスト選択・スクロール/パン等の既定動作が介入し、6px しきい値（`dndContext.svelte.ts:23,123-133`）到達前にドラッグを阻害する。通常カードは `touch-action: none`（＋ `preventDefault` 相当の抑止効果）でこれらを抑えているため成功する。

---

## 実装仕様（この通りに実装する）

### 変更1: `src/lib/components/KanbanCardGroup.svelte` — `.kanban-card-group` に `touch-action: none` を追加

現状（118-129 行あたり）:
```css
    .kanban-card-group {
        background: var(--kanban-card-bg, #ffffff);
        border: 1px solid var(--kanban-card-border, #e2e8f0);
        border-radius: var(--kanban-card-radius, 6px);
        padding: var(--kanban-card-padding, 10px 12px);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        outline: none;
        cursor: grab;
        user-select: none;
    }
```
変更後（`touch-action: none;` を1行追加）:
```css
    .kanban-card-group {
        background: var(--kanban-card-bg, #ffffff);
        border: 1px solid var(--kanban-card-border, #e2e8f0);
        border-radius: var(--kanban-card-radius, 6px);
        padding: var(--kanban-card-padding, 10px 12px);
        box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
        outline: none;
        cursor: grab;
        user-select: none;
        touch-action: none;
    }
```

### 変更2: `src/lib/components/KanbanCard.svelte` — `.kanban-card--compact` をドラッグ面として揃える

現状（258-264 行）:
```css
    .kanban-card--compact {
        padding: 4px 8px;
        cursor: default;
        user-select: text;
        touch-action: auto;
        box-shadow: none;
    }
```
変更後（`user-select` を `none`、`touch-action` を `none` に）:
```css
    .kanban-card--compact {
        padding: 4px 8px;
        cursor: default;
        user-select: none;
        touch-action: none;
        box-shadow: none;
    }
```
※トレードオフ: compact 子カード内テキストのマウス選択ができなくなる。カードグループはドラッグ面として振る舞うため、この変更を採用する。

### 変更3: `src/lib/components/KanbanCardGroup.svelte` — `handlePointerDown` で `e.preventDefault()`

現状（58-61 行）:
```ts
    function handlePointerDown(e: PointerEvent) {
        if (!groupEl) return;
        dnd.startDrag(parentCard, sourceLaneId, undefined, groupEl, e);
    }
```
変更後（`e.preventDefault()` を追加。ネイティブのテキスト選択/ドラッグ既定動作を抑止）:
```ts
    function handlePointerDown(e: PointerEvent) {
        if (!groupEl) return;
        e.preventDefault();
        dnd.startDrag(parentCard, sourceLaneId, undefined, groupEl, e);
    }
```
注記: グループ内の子ボタン（×・親参照）は `onpointerdown={(e) => e.stopPropagation()}` 済み（`KanbanCardGroup.svelte:86,94`）なので、この `preventDefault` はそれらのクリックを壊さない（イベントがグループ本体へ伝播しないため）。

### 変更4: `src/lib/components/KanbanCard.svelte` — `handlePointerDown` で `e.preventDefault()`（対称性のため）

現状（105-111 行）:
```ts
    function handlePointerDown(e: PointerEvent) {
        if (compact) return; // コンパクト表示はDnD不可
        if (!cardEl) return;
        clearTooltipTimer();
        removeBodyTooltip();
        dnd.startDrag(card, sourceLaneId, groupId, cardEl, e);
    }
```
変更後（`if (compact) return;` の後、`if (!cardEl) return;` の後に `e.preventDefault()` を追加）:
```ts
    function handlePointerDown(e: PointerEvent) {
        if (compact) return; // コンパクト表示はDnD不可
        if (!cardEl) return;
        e.preventDefault();
        clearTooltipTimer();
        removeBodyTooltip();
        dnd.startDrag(card, sourceLaneId, groupId, cardEl, e);
    }
```
注記: 展開トグルボタン（`.kanban-card-expand`）は `onpointerdown={(e) => e.stopPropagation()}` 済み（`KanbanCard.svelte:155,197,207`）なので壊れない。

---

## 真因確認（デスクトップ＋マウスで上記修正が効かない場合のみ実施）

上記は確定した CSS 非対称性の是正であり低リスクだが、マウス単独の失敗は静的解析だけでは単一原因を断定できない（JS 経路が同一のため）。修正後も Obsidian で再現する場合は、以下で真因を特定してから追加対策を立てる（この確認だけでは spec/挙動を勝手に変えない）:

1. **デモで再現確認**: `npm run demo` でボードを開き、サブカード付きデータで「カードグループ」チェックを ON にし、カードグループをマウスでドラッグ。プレーンブラウザで成功するか確認（ライブラリ起因か Obsidian 起因かの切り分け）。デモにサブカード付きデータが無ければ `demo/sampleData.ts` に用意する。
2. **Obsidian グローバル CSS の干渉調査**: Obsidian（Electron/Chromium）が祖先要素へ付与し得る `-webkit-app-region: drag` / `user-select` / `pointer-events` / `draggable` を DevTools で確認。カードグループのみに効く干渉があれば `.kanban-board` 配下で明示リセット（例: `-webkit-app-region: no-drag;`）を追加する。
3. **ポインタイベント計測**: 一時的に `pointerdown` / `pointermove` / `pointercancel` の `pointerType`・座標・発火順を記録し、Obsidian が `pointercancel` を発火しているか、6px しきい値未到達で終わっているかを特定。結果に基づき追加対策を決定する。

---

## 完了条件 / 検証

- Obsidian 埋め込み環境（デスクトップ＋マウス）で、カードグループを掴んでレーン間・レーン内へドラッグ移動できる。
- 通常カード（サブカードなし）の DnD が引き続き成功する（デグレなし）。
- グループ内の ×（集約）・親参照ボタンのクリックが引き続き動作する。
- `npm run test:function` 全通過（現状 134 件）。
- `npm run test:e2e` 全通過。カードグループのドラッグを検証する E2E ケースが無ければ `tests/e2e/kanban-board.spec.ts` に追加する（TESTING_STANDARD: 実ユーザー操作の再現。挿入位置・レーン移動の結果を検証、内部実装は検証しない）。
- `npm run build` 成功。

---

## TODO

* [x] project/issues/0028-cardgroup-dnd-embedded.md 作成
* [x] 変更1: `KanbanCardGroup.svelte` `.kanban-card-group` に `touch-action: none`
* [x] 変更2: `KanbanCard.svelte` `.kanban-card--compact` を `user-select: none` / `touch-action: none`
* [x] 変更3: `KanbanCardGroup.svelte` `handlePointerDown` に `e.preventDefault()`
* [x] 変更4: `KanbanCard.svelte` `handlePointerDown` に `e.preventDefault()`
* [ ] （必要時）真因確認3ステップの実施と追加対策 — Obsidian実機で再現する場合のみ別途実施
* [x] E2E にカードグループ DnD ケース追加（`tests/e2e/kanban-board.spec.ts` の「DnD: カードグループを掴んでレーン間に移動できる」）
* [x] `npm run test:function` 通過確認（134件全通過）
* [x] `npm run build` 成功確認
* [x] `npm run test:e2e` 通過確認（issue-0027 でテスト全面改修が完了し、36件全通過を確認）

---

## Notes (Append Only)

* 2026-07-01 — Issue 作成。ユーザー報告（Obsidian 埋め込み・デスクトップ＋マウス・通常カードは成功しカードグループのみ失敗）に基づく。原因は `KanbanCard` と `KanbanCardGroup` の CSS 非対称性（`touch-action` / `user-select` / `preventDefault` 欠落）と推定。DnD 経路そのものは 0011 で iframe セーフ化済みで JS 経路は両者同一であることを静的解析で確認。実装は未着手（ユーザー指示により保留）。
* 2026-07-01 — 仕様通り変更1〜4を実装（`KanbanCardGroup.svelte`・`KanbanCard.svelte`）。`tests/e2e/kanban-board.spec.ts` の「カードグループ表示」describe に DnD ケースを追加。`npm run test:function`（134件）・`npm run build` は通過。
* 2026-07-01 — `npm run test:e2e` は本 Issue の変更前後に関わらず全体的に失敗する（34/36 失敗）ことを確認。真因調査の結果、本 Issue の CSS/JS 修正とは無関係で、直前の「checkpoint」コミットで `demo/sampleData.ts` が旧データセット（`agm-*`/`mv-*`、`review` レーン等）から階層構造の新データセット（`req-001`/`des-001` 等）へ全面移行された一方、`tests/e2e/kanban-board.spec.ts` は旧データセット前提のまま同期されていないことが原因と判明（`git stash` で本 Issue の変更を退避した状態でも同一箇所で失敗することを確認済み）。さらにカードグループ系 E2E テストが期待する子カード `agm-002-a`/`agm-002-b` はいずれのコミット時点のデータにも存在しない。この同期整備はまさに issue-0027「階層・カードグループのデモ整備とテスト・仕上げ」（現在 open・未着手）のスコープと一致するため、本 Issue では対応しない。ユーザーとも協議の上、本 Issue はコード修正・function テスト・build の完了をもって closed とし、`test:e2e` の全体通過は issue-0027 側で対応する。
* 2026-07-01 — issue-0027 にて `tests/e2e/kanban-board.spec.ts` の全面改修が完了し、`npm run test:e2e` が36件全通過することを確認。本 Issue の完了条件を最終的に満たした。
