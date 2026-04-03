id: 0006
title: 基本UIコンポーネント（KanbanBoard, Lane, Card + DnD）
status: closed
type: feature
priority: high
assignee: unassigned
created: 2026-04-03
updated: 2026-04-03
related_specs: []
related_decisions: []
related_tasks: []

---

## 1. Background

kanbanの基本的なUI構造とDnD機能を実装する。
カード表示・レーン表示・ドラッグ&ドロップによるレーン間移動を実現する。

---

## 2. Expected Behavior

- KanbanBoardがcards配列とconfigを受け取り、レーンごとにカードを配分表示
- カードをドラッグして別レーンにドロップできる
- ドロップ時にapplyUpdateRulesが計算され、onCardMoveイベントが発火
- カードの見た目はSnippetでカスタマイズ可能（デフォルトレンダラーあり）

---

## 3. Non-Goals

- フィルタUI・レーン定義UI（issue 0007）
- デモアプリの完成（issue 0008）

---

## 4. Constraints

- svelte-dnd-action を使用
- Svelte 5 runes ($state, $derived) で反応性管理
- Svelte 5 snippet でカードのカスタムレンダリング
- ライブラリはカードデータを変更しない（イベント通知のみ）

---

## 5. Acceptance Criteria

* [ ] src/lib/components/KanbanBoard.svelte
  * [ ] Props: cards, config, fieldDefinitions?, cardSnippet?, onCardMove?, onConfigChange?, onWarnings?
  * [ ] distributeCardsでカードをレーンに配分
  * [ ] cardsやconfigの変更に反応して再配分
* [ ] src/lib/components/KanbanLane.svelte
  * [ ] use:dndzone でDnD対応
  * [ ] ドロップ時にapplyUpdateRules計算→onCardMove発火
  * [ ] レーンタイトル表示
* [ ] src/lib/components/KanbanCard.svelte
  * [ ] Snippetによるカスタムレンダリング対応
  * [ ] デフォルトレンダラー（id + 全stringフィールド表示）
* [ ] src/lib/components/index.ts — バレルエクスポート
* [ ] DnDでレーン間移動が動作する
* [ ] onCardMoveイベントにcard, updatedCard, sourceLaneId, targetLaneId, warningsが含まれる
* [ ] npm run build 成功

---

## 6. Implementation Notes

### KanbanBoard レイアウト構造
```
KanbanBoard
  ├─ [FilterBar placeholder] (issue 0007で実装)
  ├─ [LaneDefinitionBar placeholder] (issue 0007で実装)
  └─ LaneContainer (横スクロール)
       ├─ KanbanLane (lane1)
       │    ├─ KanbanCard
       │    └─ KanbanCard
       ├─ KanbanLane (lane2)
       └─ ...
```

### DnDフロー
1. use:dndzone の onconsider/onfinalize イベントを処理
2. onfinalize でドロップ先レーンのupdateRulesを適用
3. onCardMoveコールバックを呼び出し
4. 利用側がcards配列を更新→$derivedで再配分

### CSSカスタムプロパティ
- --kanban-lane-width, --kanban-lane-gap, --kanban-card-gap 等を定義
- 利用側がスタイルをオーバーライド可能

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] DnDでレーン間カード移動が動作
* [ ] ビルド成功
