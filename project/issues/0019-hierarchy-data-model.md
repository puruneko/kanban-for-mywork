id: 0019
title: 階層データモデルとカード親子ツリーユーティリティ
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
このカンバンライブラリは、カードを「ただのフラットなリスト」として扱う。markdown のタスク管理（見出し H1/H2/H3 の下に箇条書きとチェックボックスでタスクを書く形式）と連携するには、カードが「どの見出し・どのまとまりに属し、どのタスクの子か」を持てる必要がある。

**何を実装するか**:
カードに 2 つの標準フィールドを足す。①`hierarchy`（階層パス＝見出しとまとまりを順番に並べた配列）②`parentId`（親カードの id）。さらに、これらを扱う純粋関数のユーティリティ（親子マップ・子取得・所属ラベル取得）を用意する。

**この Issue のゴール**:
データ型とユーティリティ関数、およびそれらの単体テストを完成させる。UI は一切触らない。

**この Issue でやらないこと**:
グルーピング（0020）、カード表示（0021・0022）、カードグループ表示（0023〜0026）、markdown 解析、データ保存。

**注記**: Issue 0017 で同等のコードが既に存在する。本 Issue はそれを**最終仕様に合わせて確定**するもの。差分があれば本仕様を正とする。

---

## Status

open

---

## Summary

`CardData` に `hierarchy`（階層パス）と `parentId` を追加し、`KanbanBoardConfig` に階層・カードグループ設定フィールドを追加する。
`parentId` ベースのカード親子ツリーユーティリティ `cardTree.ts` を用意する。
対応 spec: hierarchy-and-card-group.spec.md（BR-001〜BR-005）。

---

## 依存関係

- 先行 Issue: なし（最初に着手する）。
- 後続 Issue: 0020〜0027 が本 Issue の型・ユーティリティに依存する。

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/models/card.ts

ファイル全体を以下に置き換える。

```typescript
/**
 * 階層パスの 1 段。
 * heading（セクション）は level を持ち、unit（ユニット）は持たない。
 */
export type HierarchySegment =
    | { type: 'heading'; level: number; name: string }
    | { type: 'unit'; name: string };

/**
 * カードデータの最小制約。
 * id のみ必須。hierarchy / parentId は階層・カードグループ機能で使う任意フィールド。
 * それ以外のフィールドは利用側が自由に定義できる。
 */
export type CardData = {
    readonly id: string;
    /** セクション/ユニットの順序付き階層パス。未設定可。 */
    hierarchy?: HierarchySegment[];
    /** カードグループ親子関係。サブカードは親カードの id を持つ。未設定可。 */
    parentId?: string;
    [key: string]: unknown;
};
```

### 2. src/lib/models/board.ts

`KanbanBoardConfig` に以下のフィールドを追加する（既存フィールドは削除・変更しない。ただし `sectionDepth` は Issue 0020 で削除予定のため本 Issue では残す）。

```typescript
/** 階層グルーピング時、グループ化に使う heading の最大レベル。最小 1、既定 2。 */
headingLevel?: number;
/** 階層グルーピング時、heading 直下でユニット段でも区切るか。既定 false。 */
showUnits?: boolean;
/** カードグループ表示（サブカードの展開）を有効にするか。既定 false。 */
cardGroupDisplay?: boolean;
/**
 * カードで表示する任意フィールドのキー一覧。
 * 階層パスとタイトルは常に表示するためここに含めない。既定 []（全て非表示）。
 */
visibleCardFields?: string[];
```

### 3. src/lib/utils/cardTree.ts（新規）

ファイル全体を以下に置き換える。`hierarchy` のユニオン型を安全に扱うため `seg.name` で参照する（heading・unit いずれも `name` を持つ）。

```typescript
import type { CardData } from '../models/card.js';

/**
 * 親 id → 直接の子カード配列 のマップを作る。
 * parentId が未設定、または存在しない id を指すカードは最上位（キー undefined）として扱う。
 * 子の順序は cards 配列の出現順を保つ。
 */
export function buildChildrenMap(cards: CardData[]): Map<string | undefined, CardData[]> {
    const ids = new Set(cards.map(c => c.id));
    const map = new Map<string | undefined, CardData[]>();
    for (const card of cards) {
        const key = (card.parentId && ids.has(card.parentId)) ? card.parentId : undefined;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(card);
    }
    return map;
}

/** card が子カードを持つか。 */
export function hasChildren(
    card: CardData,
    childrenMap: Map<string | undefined, CardData[]>
): boolean {
    return (childrenMap.get(card.id)?.length ?? 0) > 0;
}

/** card の直接の子カード配列。無ければ空配列。 */
export function getChildren(
    card: CardData,
    childrenMap: Map<string | undefined, CardData[]>
): CardData[] {
    return childrenMap.get(card.id) ?? [];
}

/**
 * card が最上位（ルート）か。
 * parentId が未設定、または cards に存在しない id を指す場合に true。
 */
export function isRootCard(card: CardData, allIds: Set<string>): boolean {
    return !(card.parentId && allIds.has(card.parentId));
}

/** card の所属段ラベル（階層パスの name を階層順に並べた配列）。無ければ空配列。 */
export function getAffiliationLabels(card: CardData): string[] {
    return (card.hierarchy ?? []).map(seg => seg.name);
}
```

### 4. エクスポート

`src/lib/models/index.ts` の先頭付近に追加する。

```typescript
export type { CardData, HierarchySegment } from './card.js';
```

（既存の `export type { CardData } from './card.js';` 行を上記で置き換える。）

`src/lib/utils/index.ts` に追加する（既存パターンに合わせる）。

```typescript
export {
    buildChildrenMap,
    hasChildren,
    getChildren,
    isRootCard,
    getAffiliationLabels,
} from './cardTree.js';
```

`src/index.ts` の Models 節を更新し、Utils 節に cardTree を追加する。

```typescript
// Models 節
export type { CardData, HierarchySegment } from "./lib/models/card.js"

// Utils 節（末尾に追加）
export {
    buildChildrenMap,
    hasChildren,
    getChildren,
    isRootCard,
    getAffiliationLabels,
} from "./lib/utils/cardTree.js"
```

### 5. テスト tests/unit/cardTree.test.ts（新規）

Vitest で以下を検証する。

```typescript
import { describe, it, expect } from 'vitest';
import {
    buildChildrenMap, hasChildren, getChildren, isRootCard, getAffiliationLabels,
} from '../../src/lib/utils/cardTree.js';
import type { CardData } from '../../src/lib/models/card.js';

const cards: CardData[] = [
    { id: 'A' },
    { id: 'a1', parentId: 'A' },
    { id: 'a2', parentId: 'A' },
    { id: 'a1x', parentId: 'a1' },
    { id: 'orphan', parentId: 'NOPE' }, // 存在しない親 → 最上位扱い
    { id: 'H', hierarchy: [{ type: 'heading', level: 1, name: 'S1' }, { type: 'unit', name: 'U1' }] },
];
```

- `buildChildrenMap`: `A` の子は `[a1, a2]`、`a1` の子は `[a1x]`、`undefined` キーに `A`・`orphan`・`H` が含まれる。
- `hasChildren`: `A`=true、`a2`=false。
- `getChildren`: `A` → 2 件、`a2` → 0 件。
- `isRootCard`: `A`=true、`a1`=false、`orphan`=true（親不在）。
- `getAffiliationLabels`: `H` → `['S1', 'U1']`、`A` → `[]`。

---

## 完了条件 / 検証

- `npm run test:function` が全件通過する（新規 cardTree.test.ts を含む）。
- `npm run build` が成功する。
- 既存テストが壊れていない。

---

## TODO

* [x] project/issues/0019-...md 作成
* [x] src/lib/models/card.ts — HierarchySegment / hierarchy / parentId
* [x] src/lib/models/board.ts — headingLevel / showUnits / cardGroupDisplay / visibleCardFields
* [x] src/lib/utils/cardTree.ts — 新規（buildChildrenMap / hasChildren / getChildren / isRootCard / getAffiliationLabels）
* [x] src/lib/models/index.ts / src/lib/utils/index.ts / src/index.ts — エクスポート
* [x] tests/unit/cardTree.test.ts — 新規
* [x] npm run test:function 通過確認（124 tests passed）
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。中止した 0017 のデータモデル範囲を、最終仕様（spec 改訂版）に合わせて再起票。
