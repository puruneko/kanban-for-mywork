id: 0004
title: コアエンジン — 更新ルール適用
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

レーンにカードをドロップした際に適用される更新ルールエンジンを実装する。
このライブラリの最重要ロジック。純粋関数として実装し、完全な単体テストを作成する。

---

## 2. Expected Behavior

`applyUpdateRules(card, rules)` が CardData と UpdateOperation[] を受け取り、
更新後のカードと警告を返す。元のカードは変更しない（イミュータブル）。

---

## 3. Non-Goals

- フィルタ評価ロジック（issue 0005）
- UI連携（issue 0006）

---

## 4. Constraints

- 純粋関数（副作用なし）
- 入力カードを変更しない（新しいオブジェクトを返す）
- ルールは配列順に逐次適用（順序が結果に影響する）

---

## 5. Acceptance Criteria

* [ ] src/lib/utils/ruleEngine.ts 実装
* [ ] applyUpdateRules 関数のエクスポート
* [ ] 8種の操作が正しく動作:
  * [ ] set — フィールド上書き、未存在時は作成
  * [ ] increment — 数値加算、未存在→0+delta、非数値→警告スキップ
  * [ ] decrement — 数値減算、同上
  * [ ] delete — フィールド削除、未存在→no-op
  * [ ] array_append — 配列に値追加、未存在→[value]、非配列→警告
  * [ ] array_remove — 配列から値削除、未存在/非配列→no-op
  * [ ] toggle — boolean反転、未存在→true、非boolean→警告
  * [ ] clear — フィールドをnullに
* [ ] 複数ルールの逐次適用が正しく動作
* [ ] 元のカードが変更されないことを確認
* [ ] 警告が適切に生成される
* [ ] tests/unit/ruleEngine.test.ts — 全操作・エッジケースのテスト
* [ ] npm run test:function 全テスト通過

---

## 6. Implementation Notes

### 関数シグネチャ
```typescript
function applyUpdateRules(card: CardData, rules: UpdateOperation[]): RuleApplicationResult
```

### エッジケース重点テスト項目
- increment/decrement: 未存在フィールド、非数値フィールド、負のdelta
- array_append: 未存在フィールド、非配列フィールド、重複値の追加
- array_remove: 値が存在しない場合、配列が空の場合
- toggle: 未存在フィールド、非booleanフィールド
- 複数ルールの組み合わせ: set→increment、array_append→array_remove
- idフィールドの不変性（ルールでidを変更しようとした場合の挙動）

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] 単体テスト全通過
* [ ] エッジケーステスト網羅
