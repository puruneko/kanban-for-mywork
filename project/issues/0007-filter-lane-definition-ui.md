id: 0007
title: フィルタUI・レーン定義UI
status: closed
type: feature
priority: medium
assignee: unassigned
created: 2026-04-03
updated: 2026-04-03
related_specs: []
related_decisions: []
related_tasks: []

---

## 1. Background

kanbanボード上部に2段の横長エリアを設け、1段目にグローバルフィルタ設定UI、2段目にレーン定義UIを配置する。
Jira/ServiceNow風の「キー＋演算子＋値＋AND/OR」形式で設定可能にする。

---

## 2. Expected Behavior

- FilterBar: グローバルフィルタをGUIで設定。設定変更時にカードの表示が即座にフィルタされる
- LaneDefinitionBar: 各レーンのフィルタ条件と更新ルールをGUIで設定・編集。レーン入れ替え時にUI追従
- FilterBuilder: 再利用可能なフィルタ条件エディタ（FilterBar・LaneDefinitionBar両方で使用）
- UpdateRuleEditor: 更新ルール（8種のオペレーション）をGUIで設定

---

## 3. Non-Goals

- フィルタ評価ロジック自体（issue 0005で実装済み）
- DnD処理（issue 0006で実装済み）

---

## 4. Constraints

- キーはライブラリ側で定義しない。FieldDefinitionを通じて利用側から提供される
- FieldDefinitionが未提供の場合、フリーテキストでキーを入力可能
- AND/ORグループはネスト可能（再帰的UI）

---

## 5. Acceptance Criteria

* [ ] src/lib/components/FilterBuilder.svelte
  * [ ] FilterConditionの追加・削除・編集
  * [ ] AND/ORグループの作成・ネスト
  * [ ] FieldDefinitionからキー候補をサジェスト
  * [ ] FieldDefinition未提供時はフリーテキスト入力
  * [ ] ComparisonOperatorの選択UI
  * [ ] FilterGroupオブジェクトの出力
* [ ] src/lib/components/FilterBar.svelte
  * [ ] FilterBuilderを内包
  * [ ] グローバルフィルタの表示・編集
  * [ ] onFilterChangeイベント発火
* [ ] src/lib/components/LaneDefinitionBar.svelte
  * [ ] 各レーンの上部に配置
  * [ ] レーン入れ替え時にUI追従
  * [ ] レーンのフィルタ条件編集（FilterBuilder使用）
  * [ ] レーンの更新ルール編集（UpdateRuleEditor使用）
* [ ] src/lib/components/UpdateRuleEditor.svelte
  * [ ] 8種のオペレーションを選択・設定
  * [ ] ルールの追加・削除・並べ替え
  * [ ] FieldDefinitionからキー候補をサジェスト
* [ ] KanbanBoardとの統合（FilterBar・LaneDefinitionBarの配置）

---

## 6. Implementation Notes

### FilterBuilder UI構成
```
[AND/OR切替] グループ
  ├─ [キー選択] [演算子選択] [値入力] [削除ボタン]
  ├─ [キー選択] [演算子選択] [値入力] [削除ボタン]
  ├─ [サブグループ] (ネスト)
  │    └─ ...
  ├─ [+ 条件追加]
  └─ [+ グループ追加]
```

### UpdateRuleEditor UI構成
```
ルール一覧
  ├─ [操作種別選択] [キー選択] [値/delta入力] [削除ボタン]
  ├─ ...
  └─ [+ ルール追加]
```

### レーン定義UIの配置
- LaneDefinitionBarは各レーンのヘッダー上部に配置
- レーンがDnDで入れ替わった場合、対応するUIも追従
- 折りたたみ可能にしてスペース節約

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] フィルタ設定がリアルタイムでカード表示に反映
* [ ] レーン定義の編集がリアルタイムでカード配分に反映
