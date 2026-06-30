id: 0027
title: 階層・カードグループのデモ整備とテスト・仕上げ
status: open
type: feature
priority: high
assignee: unassigned
created: 2026-06-30
updated: 2026-06-30
related_specs: [hierarchy-and-card-group.spec.md]
related_decisions: []
related_tasks: []

---

## 背景と目的（人間向け説明）

**なぜ実装するか**:
0019〜0026 の機能を、実際に触って確認できるデモと、壊れないことを保証するテストで仕上げる。サンプルデータに階層パスとサブカードが無いと、機能を確認できない。

**何を実装するか**:
①サンプルデータに階層パス（heading/unit）とサブカード（parentId、サブ・サブサブ）を追加。②機能テスト（グループ ID 生成・所属段・ツリー）と E2E（階層グルーピング・カード表示項目・カードグループ展開/集約/全展開/全集約/親フォーカス）を追加。③ビルド確認。

**この Issue のゴール**:
デモで全機能が確認でき、`npm run test:function` / `npm run test:e2e` / `npm run build` が通ること。

**この Issue でやらないこと**:
新しい機能追加（0019〜0026 で完結）。

---

## Status

open

---

## Summary

サンプルデータに階層パスとサブカード階層を追加し、機能テスト・E2E テストを整備してビルドを確認する。
対応 spec: hierarchy-and-card-group.spec.md（VERIFICATION METHOD）。

---

## 依存関係

- 先行 Issue: 0019〜0026 すべて。

---

## 実装仕様（詳細・この通りに実装する）

### 1. demo/sampleData.ts

1-1. `sampleFieldDefinitions` から `{ key: 'section', ... }` を削除（0020 済みなら不要）。

1-2. 既存カードに `hierarchy` を付与する。例（kaisou_my_idea.md の構造に対応）:

```typescript
{
    id: 'taskA', title: 'タスクA', status: '進行中',
    hierarchy: [
        { type: 'heading', level: 1, name: 'セクションH1' },
        { type: 'heading', level: 2, name: 'セクションH2' },
        { type: 'heading', level: 3, name: 'セクションH3' },
        { type: 'unit', name: 'ユニット' },
    ],
},
```

1-3. サブカード階層を追加する（parentId でつなぐ。サブ・サブサブまで）。

```typescript
{ id: 'subA', title: 'サブa', status: '未完了', parentId: 'taskA',
  hierarchy: [/* taskA と同じ階層 */] },
{ id: 'subB', title: 'サブb', status: '進行中', parentId: 'taskA',
  hierarchy: [/* 同上 */] },
{ id: 'subW', title: 'サブサブw', status: '未完了', parentId: 'subB', hierarchy: [/* 同上 */] },
{ id: 'subX', title: 'サブサブx', status: '完了',  parentId: 'subB', hierarchy: [/* 同上 */] },
```

- 最低 2 セクション・各セクションに複数ユニット・1〜2 個の 3 階層サブカードを用意し、heading レベル/ユニット表示/カードグループ展開の挙動を全て確認できるようにする。

1-4. `sampleGroups` は階層グループ ID（` / ` 連結、ユニット表示の有無で変化）に合わせるか、未定義のままにして自動グループ名に任せる。

### 2. demo/App.svelte

- `config` に `cardGroupDisplay`・`headingLevel`・`showUnits`・`visibleCardFields` の初期値を渡せること（既定: cardGroupDisplay=false, headingLevel=2, showUnits=false, visibleCardFields=[]）。
- カスタム `cardSnippet` を使っている場合、カードグループ表示の確認のために**既定描画**（snippet 無し）でも起動できるデモ切替を用意するか、snippet を本機能対応にする。最小対応として、デモは既定描画（visibleCardFields でフィールドを出す）に切り替える。

### 3. 機能テスト tests/unit/

3-1. `cardTree.test.ts`（0019 で作成済みに追記）: `getRootId`・`getGeneratedGroups` 相当のロジック（純粋関数部分）・`getDisplayedAffiliation` を検証。

3-2. `cardDistribution.test.ts`: `resolveHierarchyGroupId`・`hierarchyGroupKind`・`distributeCardsByHierarchy` を検証（0020）。
- `getDisplayedAffiliation` と `resolveHierarchyGroupId` の採用段数が一致することのクロステスト。

### 4. E2E テスト tests/e2e/

`kanban-board.spec.ts` に追加、または `hierarchy-card-group.spec.ts` を新設。Playwright で:

- 階層グルーピング: グループ選択「階層」→ heading レベル変更でグループ粒度が変わる。ユニット表示 ON でユニットグループが現れる。
- カード表示項目: 既定でタイトルのみ → 設定で status を ON にすると表示される。
- カードグループ: 「カードグループ」ON → サブカードがレーンから消えルートのみ。ルート展開でサブカード一覧が出る。サブカード（子持ち）展開で新しいカードグループが生成される。×で集約し親へ戻る。全展開/全集約が効く。

### 5. ビルド・回帰

- `npm run test:function` 全通過。
- `npm run test:e2e` 全通過。
- `npm run build` 成功。
- 既存テスト（DnD・フィルタ・グループ）が壊れていない。

---

## 完了条件 / 検証

- 上記 4・5 がすべて通る。
- デモで 0019〜0026 の全機能を手動確認できる。

---

## TODO

* [ ] project/issues/0027-...md 作成
* [ ] demo/sampleData.ts — hierarchy / parentId サブカード階層追加・section 削除
* [ ] demo/App.svelte — 既定描画＋新 config 初期値
* [ ] tests/unit/cardTree.test.ts / cardDistribution.test.ts — 追加
* [ ] tests/e2e/ — 階層グルーピング・カード表示項目・カードグループ操作
* [ ] npm run test:function 通過確認
* [ ] npm run test:e2e 通過確認
* [ ] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。0019〜0026 の検証・デモ・仕上げを担当。
