id: 0014
title: UX改善 — クリック誤発火防止・状態変化なし移動通知・レーン設定UI
status: closed
type: enhancement
priority: high
assignee: unassigned
created: 2026-06-26
updated: 2026-06-26
related_specs: []
related_decisions: []
related_tasks: []

---

## Status

open

---

## Summary

3つの独立したUX改善をまとめて実装する。

1. カードクリック時にDnDが誤発火する問題の修正
2. 移動完了イベントを常に発生させつつ、状態変化なし時はデータ更新をスキップ可能に
3. レーン設定UI（タイトル・表示非表示・DnD並べ替え・追加・削除）

---

## Current Direction

### (1) クリック誤発火防止
- `dndContext.svelte.ts` の `startDrag` を「ペンディング」方式に変更
- `pointerdown` 時点ではゴーストを作らず、ポインタをキャプチャして始点座標のみ記録
- `updateDrag` でしきい値（6px）を超えた移動が検出された時点で実際のドラッグを開始
- `pointerup` でしきい値未到達（= クリック）の場合はコールバックを呼ばずにペンディングを解除

### (2) 移動完了時の状態変化フラグ
- `DndCommitCallback` と `CardMoveEvent` に `stateChanged: boolean` を追加
- `stateChanged = targetLaneId !== sourceLaneId`
- `commitDrop` は有効なドロップ先がある場合は **常に** コールバックを呼ぶ（従来: 異なるレーンのみ）
- `KanbanBoard` 側で `stateChanged === false` の場合 updateRules の適用をスキップ

### (3) レーン設定UI
- `LaneDefinition` に `visible?: boolean` を追加（既定値: `true`）
- 新規コンポーネント `LaneSettingsPanel.svelte`
  - ボードに重なるオーバーレイとして表示
  - レーンリスト: タイトル編集（blur/Enter で確定）・表示非表示トグル・削除ボタン
  - ポインタベースの並べ替え（ドラッグハンドル）
  - 追加ボタン（空フィルタの新規レーン）
  - 変更は即時反映（保存ボタンなし）
- `BoardSettingsPanel` に「レーン設定…」ボタンを追加
- `KanbanBoard` に `showLaneSettings` 状態を追加、`visibleLanes` で描画レーンをフィルタ

---

## TODO

* [x] project/issues/0014-...md 作成
* [x] src/lib/models/lane.ts — visible? 追加
* [x] src/lib/models/events.ts — stateChanged 追加
* [x] src/lib/context/dndContext.svelte.ts — しきい値ドラッグ・常時コールバック
* [x] src/lib/components/KanbanCard.svelte — e.preventDefault 削除
* [x] src/lib/components/KanbanBoard.svelte — handlePointerUp 更新・LaneSettingsPanel 追加・visibleLanes
* [x] src/lib/components/BoardSettingsPanel.svelte — onOpenLaneSettings prop 追加
* [x] src/lib/components/LaneSettingsPanel.svelte — 新規作成
* [x] src/lib/components/index.ts — LaneSettingsPanel エクスポート
* [x] npm run test:function 通過確認（98件）
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-26 — Issue 作成。3件の改善を1イシューにまとめて実装。
