# Kanban Library 実装計画

## 概要

Svelte 5 + TypeScript + Vite によるkanbanライブラリを新規作成する。
Obsidian等のmarkdownアプリ拡張機能として利用することを想定した汎用ライブラリ。

### コアコンセプト

**レーン＝フィルタ＋更新ルール**

- 各レーンはフィルタ条件（どのカードを表示するか）と更新ルール（ドロップ時にカードをどう変更するか）を持つ
- カードをDnDでレーン間移動すると、移動先レーンの更新ルールが適用される
- ライブラリはカードデータを直接変更せず、イベントで変更内容を通知し、利用側がデータ更新を行う（ステートレス設計）

---

## アーキテクチャ決定事項

| 項目 | 決定 | 理由 |
|------|------|------|
| カード配置 | 最初に一致したレーンのみ | 一般的なkanbanの挙動。order順で評価 |
| データ更新 | イベント通知方式 | Obsidianではmarkdownファイルが真のデータソース |
| フィルタUI | 自前実装 | API設計の自由度。外部依存の最小化 |
| DnDライブラリ | svelte-dnd-action | 成熟度が高くSvelte 5対応済み |
| 更新オペレーション | 8種 | set, increment, decrement, delete, array_append, array_remove, toggle, clear |

---

## 技術スタック

- Svelte 5 (runes: $state, $derived, snippet)
- TypeScript (strict mode)
- Vite (library mode build)
- svelte-dnd-action (DnD)
- Vitest (単体テスト)
- Playwright (E2Eテスト)

---

## ファイル構成

```
src/
  index.ts                          # バレルエクスポート
  lib/
    components/
      KanbanBoard.svelte            # メインコンテナ
      KanbanLane.svelte             # レーン列
      KanbanCard.svelte             # カードラッパー（DnD対応）
      FilterBar.svelte              # グローバルフィルタUI
      LaneDefinitionBar.svelte      # レーン定義UI（レーン上部）
      FilterBuilder.svelte          # フィルタ条件エディタ（再利用可能）
      UpdateRuleEditor.svelte       # 更新ルールエディタ
      index.ts
    models/
      card.ts                       # CardData型
      lane.ts                       # LaneDefinition型
      board.ts                      # KanbanBoardConfig型
      filter.ts                     # FilterGroup, FilterCondition型
      updateRule.ts                 # UpdateOperation型, RuleWarning型
      events.ts                     # イベント型
      fieldDefinition.ts            # FieldDefinition型（利用側が提供）
      index.ts
    utils/
      ruleEngine.ts                 # 更新ルール適用エンジン
      filterEvaluator.ts            # フィルタ評価
      cardDistribution.ts           # カード→レーン配分
      index.ts
demo/
  index.html
  main.ts
  App.svelte
  sampleData.ts                     # サンプルデータ
tests/
  unit/
    ruleEngine.test.ts
    filterEvaluator.test.ts
    cardDistribution.test.ts
  e2e/
    kanban-board.spec.ts
```

---

## 実装フェーズ

### Phase 1: プロジェクト初期化 (issue 0002)

設定ファイル群の作成とビルド環境構築。

### Phase 2: データモデル定義 (issue 0003)

全型定義の作成。ライブラリのAPI境界を確定する。

### Phase 3: コアエンジン — 更新ルール (issue 0004)

ruleEngine.ts の実装と単体テスト。ライブラリの最重要ロジック。

### Phase 4: コアエンジン — フィルタ評価 (issue 0005)

filterEvaluator.ts と cardDistribution.ts の実装と単体テスト。

### Phase 5: 基本UIコンポーネント (issue 0006)

KanbanBoard, KanbanLane, KanbanCard。DnD統合。

### Phase 6: フィルタ・レーン定義UI (issue 0007)

FilterBuilder, FilterBar, LaneDefinitionBar, UpdateRuleEditor。

### Phase 7: デモアプリ (issue 0008)

demo/ 以下にサンプル利用例アプリを作成。

### Phase 8: E2Eテスト・仕上げ (issue 0009)

Playwright E2Eテスト、CSSテーマ対応、バレルエクスポート整備。

---

## データモデル概要

### CardData
```typescript
type CardData = { readonly id: string; [key: string]: unknown };
```

### UpdateOperation (8種)
| 操作 | 動作 | エッジケース |
|------|------|------------|
| set | フィールドを値で上書き | 未存在→作成 |
| increment | 数値に加算 | 未存在→0+delta、非数値→警告スキップ |
| decrement | 数値から減算 | 同上 |
| delete | フィールド削除 | 未存在→no-op |
| array_append | 配列に値追加 | 未存在→[value]作成、非配列→警告 |
| array_remove | 配列から値削除 | 未存在/非配列→no-op |
| toggle | boolean反転 | 未存在→true、非boolean→警告 |
| clear | フィールドをnullに | 常に成功 |

### FilterGroup (再帰的)
```typescript
type FilterGroup = { logic: 'and' | 'or'; conditions: (FilterCondition | FilterGroup)[] };
type FilterCondition = { key: string; operator: ComparisonOperator; value?: unknown };
```

### LaneDefinition
```typescript
type LaneDefinition = {
  readonly id: string; title: string;
  filter: FilterGroup;
  updateRules: UpdateOperation[];
  order: number;
};
```

---

## イベントフロー（DnD時）

1. ユーザーがカードをレーンAからレーンCにドラッグ&ドロップ
2. ライブラリが `applyUpdateRules(card, laneC.updateRules)` を計算
3. `onCardMove({ card, updatedCard, sourceLaneId, targetLaneId, warnings })` を発火
4. 利用側がイベントを受け取り、データソースを更新
5. 利用側が更新後のcards配列をライブラリに渡す
6. ライブラリが `distributeCards` でカードを再配分・表示更新
