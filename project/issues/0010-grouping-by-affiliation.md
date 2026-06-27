id: 0010
title: 所属（グループ）によるカード分類とスタック表示
status: closed
type: feature
priority: high
assignee: unassigned
created: 2026-06-21
updated: 2026-06-21
related_specs: []
related_decisions: []
related_tasks: []

---

## Status

open

---

## Summary

カードに「所属」（グループ）の概念を追加する。
所属はカードの任意フィールドの値で表現し、所属ごとにカンバン行をスタック表示する。
ヘッダー（レーン名行）は全グループで共有する。
グループをまたいだカード移動は設定スイッチで制御し、既定値は「移動できない」とする。

---

## Current Direction

- `KanbanBoardConfig` に `groupBy?: string`・`groups?: GroupDefinition[]`・`allowCrossGroupMove?: boolean` を追加
- `GroupDefinition` 型を新設（id, label, order）
- `distributeCardsByGroup()` ユーティリティを新設
- `KanbanGroup.svelte` 新コンポーネントでグループ行を描画
- `KanbanLane.svelte` に `dndType` prop を追加し、グループ間移動制御を実装
- `BoardSettingsPanel.svelte` 新コンポーネントで設定UI（groupByフィールド・allowCrossGroupMove トグル）
- `KanbanBoard.svelte` でグループモード / フラットモードを切り替え

---

## TODO

* [x] project/issues/0010-grouping-by-affiliation.md 作成
* [ ] src/lib/models/group.ts — GroupDefinition 型
* [ ] src/lib/models/board.ts — groupBy / groups / allowCrossGroupMove 追加
* [ ] src/lib/models/events.ts — ConfigChangeEvent は既存のまま（config全体を返すので変更不要）
* [ ] src/lib/utils/cardDistribution.ts — distributeCardsByGroup() 追加
* [ ] src/lib/components/KanbanLane.svelte — dndType prop 追加
* [ ] src/lib/components/KanbanGroup.svelte — 新コンポーネント
* [ ] src/lib/components/BoardSettingsPanel.svelte — 設定UI新コンポーネント
* [ ] src/lib/components/KanbanBoard.svelte — グループモード対応
* [ ] src/lib/components/index.ts — 新コンポーネントをエクスポート
* [ ] src/index.ts — GroupDefinition 型 / 新コンポーネント / distributeCardsByGroup をエクスポート
* [ ] demo/sampleData.ts — 所属フィールドをサンプルカードに追加
* [ ] demo/App.svelte — グループ表示デモ対応
* [ ] tests/unit/cardDistribution.test.ts — distributeCardsByGroup のテスト追加
* [ ] npm run test:function 通過確認
* [ ] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-21 — Issue作成。ユーザー要件を整理し実装方針を決定。
  DnD制御は svelte-dnd-action の `type` オプションを利用。
  `allowCrossGroupMove: false` のとき各グループに固有の dndType（`group-{groupId}`）を設定。
  `allowCrossGroupMove: true` のとき全レーンで共通 dndType（`kanban-card`）を設定。
* 2026-06-22 — グループモードの 2 件の不具合を修正:
  (1) グループモードでレーン移動できない: `KanbanLane` が `lane.id` のみをレジストリキーとして
  登録するため、同じ `lane.id`（例: 'wip'）を持つ複数グループのレーンが後勝ちで上書きされていた。
  修正: レジストリキーを `"${groupId ?? ''}::${laneId}"` の複合キーに変更。`LaneRegistration` に
  `laneId` フィールドを追加し、`findTargetLane` はキーではなく `laneId` フィールドを返す。
  また `sourceGroupId`・`targetGroupId` をリアクティブステートとして DnD コンテキストに追加し、
  `isSource`/`isTarget` 判定や `lastDrop` のレーンインスタンス特定もグループ対応した。
  (2) カード移動後にグループ設定がリセット: `KanbanBoard` の `$effect` が `config` プロップが
  更新されるたびに `groupBy` など全ローカルステートを再初期化していた。修正: `$effect` を削除し、
  ローカルステートを初期 `config` から一度だけ静的初期化する方式に変更。各ハンドラーがローカルステートを
  更新後に `onConfigChange` を呼んで親と同期する一方向フローを維持。
  全ユニットテスト 85 件・E2E テスト 8 件通過。ビルド成功確認。
