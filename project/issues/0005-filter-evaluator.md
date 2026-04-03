id: 0005
title: コアエンジン — フィルタ評価・カード配分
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

グローバルフィルタとレーンフィルタの評価ロジック、およびカードをレーンに配分するロジックを実装する。

---

## 2. Expected Behavior

- `evaluateFilter(card, filter)` がカードがフィルタ条件に合致するかを判定
- `distributeCards(cards, lanes, globalFilter?)` がカードをレーンに配分
  - globalFilterで事前フィルタ → lanes をorder順にソート → 各カードを最初に一致したレーンに配置

---

## 3. Non-Goals

- フィルタUIの実装（issue 0007）
- DnD連携（issue 0006）

---

## 4. Constraints

- 純粋関数
- カードは最初に一致したレーン（order順）のみに配置
- FilterGroupは再帰的に評価

---

## 5. Acceptance Criteria

* [ ] src/lib/utils/filterEvaluator.ts 実装
* [ ] evaluateFilter 関数
* [ ] 全ComparisonOperator対応:
  * [ ] eq, neq — 厳密等価
  * [ ] gt, gte, lt, lte — 数値比較（非数値→false）
  * [ ] contains, not_contains — 文字列部分一致
  * [ ] starts_with, ends_with — 文字列前方/後方一致
  * [ ] is_empty, is_not_empty — undefined/null/""/[]判定
  * [ ] array_includes, array_not_includes — 配列要素の存在判定
* [ ] AND/ORグループのネスト評価
* [ ] src/lib/utils/cardDistribution.ts 実装
* [ ] distributeCards 関数 — globalFilter適用→order順で最初一致レーンに配置
* [ ] どのレーンにも一致しないカードの扱い（表示しない）
* [ ] tests/unit/filterEvaluator.test.ts
* [ ] tests/unit/cardDistribution.test.ts
* [ ] npm run test:function 全テスト通過

---

## 6. Implementation Notes

### evaluateFilter
- FilterGroupのlogicがandの場合: 全conditionsがtrueならtrue
- FilterGroupのlogicがorの場合: いずれかのconditionsがtrueならtrue
- conditionがFilterGroupの場合: 再帰評価
- conditionがFilterConditionの場合: card[key]とvalueをoperatorで比較

### distributeCards
- globalFilterがあれば先にフィルタ
- lanesをorder昇順ソート
- 各カードについて、lanesを順に評価し最初に一致したレーンに配置
- 一致しないカードはどのレーンにも含まれない

### 型強制ルール
- 文字列比較(contains等): String()で変換
- 数値比較(gt等): typeof !== 'number' なら false
- eq/neq: JSON互換の厳密等価

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] 単体テスト全通過
