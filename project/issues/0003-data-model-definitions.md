id: 0003
title: データモデル定義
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

ライブラリのAPI境界となる全型定義を作成する。
後続のコアエンジン実装・UIコンポーネント実装の基盤となる。

---

## 2. Expected Behavior

src/lib/models/ 以下に型定義ファイルが存在し、src/index.ts からエクスポートされる。

---

## 3. Non-Goals

- 型を使ったロジックの実装（issue 0004, 0005で行う）
- UIコンポーネントのProps定義（issue 0006で行う）

---

## 4. Constraints

- CardDataはgenericなRecord型（id以外は自由）
- UpdateOperationはdiscriminated union（type フィールドで識別）
- FilterGroupは再帰構造（ネスト可能）
- 利用側がFieldDefinitionでフィールドスキーマを提供する設計

---

## 5. Acceptance Criteria

* [ ] src/lib/models/card.ts — CardData型
* [ ] src/lib/models/updateRule.ts — UpdateOperation型（8種）、RuleWarning型、RuleApplicationResult型
* [ ] src/lib/models/filter.ts — ComparisonOperator型、FilterCondition型、FilterGroup型
* [ ] src/lib/models/lane.ts — LaneDefinition型
* [ ] src/lib/models/board.ts — KanbanBoardConfig型
* [ ] src/lib/models/events.ts — CardMoveEvent型、ConfigChangeEvent型
* [ ] src/lib/models/fieldDefinition.ts — FieldDefinition型
* [ ] src/lib/models/index.ts — バレルエクスポート
* [ ] src/index.ts からmodels全体をre-export
* [ ] npm run build 成功（型定義がdist/に出力される）

---

## 6. Implementation Notes

### CardData
```typescript
type CardData = { readonly id: string; [key: string]: unknown };
```

### UpdateOperation（8種）
set, increment, decrement, delete, array_append, array_remove, toggle, clear

### FilterGroup（再帰的）
```typescript
type FilterGroup = { logic: 'and' | 'or'; conditions: (FilterCondition | FilterGroup)[] };
```

### LaneDefinition
filter（表示条件）+ updateRules（ドロップ時の更新ルール）+ order（表示順）

### FieldDefinition
利用側がキーのスキーマを提供。type: string | number | boolean | array | date。
options で選択肢のサジェストが可能。

---

## 7. Definition of Done

* [ ] 全型定義ファイル作成
* [ ] ビルド成功
* [ ] 型定義がdist/に正しく出力される
