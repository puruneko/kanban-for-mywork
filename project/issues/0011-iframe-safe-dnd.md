id: 0011
title: iframe・特殊パネル内での DnD 位置計算の自己完結再実装
status: resolved
type: refactor
priority: high
assignee: unassigned
created: 2026-06-22
updated: 2026-06-22
related_specs: []
related_decisions: []
related_tasks: []

---

## Status

open

---

## Summary

外部ライブラリ `svelte-dnd-action` が `document.body` への ghost 追加と `window.scroll` 依存の座標計算を行うため、iframe・VSCode webview・shadow DOM などの埋め込み環境で DnD が正しく動作しない。
位置計算をこのライブラリ内に閉じた形で再実装し、外部 DnD ライブラリへの依存を廃止する。

---

## Current Direction

- `svelte-dnd-action` を廃止し、自前のポインターイベントベース DnD に置き換える
- すべての座標計算を `KanbanBoard` ルート要素基準（`getBoundingClientRect()` 差分）で行う
- ドラッグゴーストを `document.body` ではなくボード自身の DOM 内に配置する
- `KanbanBoard` をイベントコーディネーターとし、`onpointermove`・`onpointerup`・`onpointercancel` をボードレベルで受信する
- `KanbanLane` はパッシブな DropTarget として lane 要素を DnD コンテキストに登録する
- `KanbanCard` は `onpointerdown` でドラッグ開始を通知する
- クロスグループ移動制限は `svelte-dnd-action` の `type` ではなくヒットテスト内のフィルタリングで実現する
- 既存の `sourceLane` 特定バグ（3レーン以上で誤動作）もこの実装で自然に解消する

---

## TODO

* [x] project/issues/0011-iframe-safe-dnd.md 作成
* [x] src/lib/utils/dnd.ts — 純粋 TS の DnD ユーティリティ（ヒットテスト・ghost 操作）
* [x] src/lib/context/dndContext.svelte.ts — Svelte 5 runes ベースの DnD コンテキスト
* [x] src/lib/components/KanbanCard.svelte — onpointerdown 追加、sourceLaneId/groupId prop 追加
* [x] src/lib/components/KanbanLane.svelte — svelte-dnd-action 除去、lane 登録、displayCards 導出
* [x] src/lib/components/KanbanGroup.svelte — dndType prop 削除、groupId を KanbanLane に転送
* [x] src/lib/components/KanbanBoard.svelte — DnD コーディネーター化、getDndType() 削除
* [x] tests/unit/dnd.test.ts — 純粋 DnD ユーティリティのユニットテスト（新規）
* [x] tests/e2e/kanban-board.spec.ts — dragCardToLane ヘルパー更新（サンプルデータ変更にも対応）
* [x] package.json から svelte-dnd-action を削除
* [x] npm run test:function 通過確認（83件/4ファイル）
* [x] npm run test:e2e 通過確認（8件全通過）
* [x] npm run build 成功確認

---

## History

### 2026-06-25 00:00

- User Instruction:
  - FilterBuilder の「+ グループ」ボタン（ネスト条件グループ追加）を廃止する
  - クロスレーンドラッグ中、ソースレーンのカードをゴースト（半透明ダミー）として残す。同一レーン内移動は従来通り。

- Change:
  - Added TODO: FilterBuilder.svelte の addGroup 関数と "+ グループ" ボタンを削除
  - Added TODO: KanbanLane.svelte の displayCards をクロスレーンドラッグ中にソースカードを除去しないよう変更
  - Added TODO: KanbanLane.svelte にゴーストラッパー（opacity 低減）のレンダリングと CSS 追加

- Rationale:
  - ネストグループフィルタは使われず混乱を招くため廃止
  - クロスレーンドラッグ中にカードが消えるとレイアウトが崩れ、元の位置が分かりにくいため

---

## Notes (Append Only)

* 2026-06-22 — Issue 作成・実装完了。ユーザー要件を整理し実装方針を決定。
  iframe セーフな座標計算の原理: `clientX/Y` と `getBoundingClientRect()` は iframe 内で
  共に iframe の viewport 基準になるため、差分計算で一貫した結果が得られる。
  `document.body` と `window.scroll` への依存をゼロにすることで埋め込み環境での動作を保証する。
* 2026-06-22 — 実装完了。重要な発見: カード要素に setPointerCapture するとドラッグ開始直後に
  Svelte が displayCards を更新してカード要素を DOM から除去し lostpointercapture が発火する。
  ボード要素でキャプチャすることで解決（KanbanBoard.onpointerdown で startDrag 後に capture）。
  全ユニットテスト 83 件・E2E テスト 8 件通過。ビルド成功確認。
* 2026-06-22 — ユーザー報告の 2 件の不具合を修正:
  (1) レーン移動できない: findTargetLane がヒット要素として .kanban-lane-body のみを使用していた
  ため、レーンヘッダー上にドロップすると targetLaneId が null になっていた。修正: LaneRegistration
  に hitEl（レーン全体）と bodyEl（ボディのみ、挿入インデックス計算用）を分離して登録する方式に変更。
  また setPointerCapture の呼び出しを startDrag 内（_boardEl に対して）に移動してタイミング問題を解消。
  (2) レーン移動後に自動ソートされる: ドロップ後に distributeCards が再実行されカードが元の
  cards 配列順に戻っていた。修正: DnD コンテキストに lastDrop を追加し、KanbanLane が
  stableCards（非リアクティブ _stableOrder で循環依存を防ぐ）を管理してドロップ位置に挿入。
  初期値を cards prop から設定しマウント直後のフラッシュも解消。
  全ユニットテスト 84 件・E2E テスト 8 件通過。ビルド成功確認。
