id: 0023
title: カードグループ表示モードの基盤（状態・ツールバー・非ルート非表示）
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
サブカード（親子関係のあるカード）を展開して見られる「カードグループ表示」モードを入れる前に、その土台となる状態管理と操作 UI、レーンに出すカードの絞り込みを用意する。

**何を実装するか**:
①「カードグループ」チェックと「全展開」「全集約」ボタンをツールバーに追加。②展開中カード ID・フォーカス中カード ID をライブラリ内で保持し、`boardContext` から配る。③カードグループ表示が ON のとき、レーンには**ルートカード（親を持たないカード）だけ**を出す（子カードは親を展開したときに出る）。

**この Issue のゴール**:
カードグループ表示の ON/OFF・全展開・全集約・展開状態管理・フォーカス状態管理・ルートカード絞り込みが揃うこと。実際の描画は 0024・0025 で行う。

**この Issue でやらないこと**:
カードグループの見た目（0024）、サブカード展開の新規生成（0025）、フォーカス装飾の見た目（0026）。本 Issue は状態・データ・ツールバーまで。

---

## Status

open

---

## Summary

`cardGroupDisplay` の ON/OFF と展開／フォーカス状態を `boardContext` で管理し、ツールバーに操作 UI を追加する。
カードグループ表示が ON のとき、レーン配分に渡すカードをルートカードのみに絞る。
対応 spec: hierarchy-and-card-group.spec.md（BR-022・BR-040〜BR-043、フォーカス状態の State Model）。

---

## 依存関係

- 先行 Issue: 0019（cardTree・config）、0020（ツールバーの hierarchy コントロール）。
- 後続 Issue: 0024・0025・0026 が本 Issue の context API を使う。

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/context/boardContext.ts

`BoardContext` 型を以下に拡張する（0021・0022 で足したメンバも含む最終形）。

```typescript
import type { CardData } from '../models/card.js';

export const BOARD_CONTEXT_KEY = Symbol('kanban-board');

export type BoardContext = {
    readonly tooltipDelay: number;

    // 0021/0022
    readonly visibleCardFields: string[];
    readonly fieldLabels: Map<string, string>;
    affiliationFor(card: CardData): string[];

    // カードグループ表示
    readonly cardGroupDisplay: boolean;
    readonly expandedIds: Set<string>;
    readonly focusedCardId: string | undefined;
    /** card id の直接の子カード配列。 */
    getChildCards(cardId: string): CardData[];
    /** card id のカードを返す（親参照のタイトル解決などに使う）。 */
    getCard(cardId: string): CardData | undefined;
    /** 展開/集約をトグルする。 */
    toggleExpand(cardId: string): void;
    /** フォーカス対象を設定/解除する。 */
    setFocusedCard(cardId: string | undefined): void;
    /** 指定カードグループへスクロールする。 */
    focusCardGroup(cardId: string): void;
};
```

### 2. src/lib/components/KanbanBoard.svelte

2-1. ローカル状態を追加する。

```typescript
let cardGroupDisplay = $state<boolean>(config.cardGroupDisplay ?? false);
let expandedIds = $state<Set<string>>(new Set());
let focusedCardId = $state<string | undefined>(undefined);
```

2-2. 派生を追加する（cardTree から import）。

```typescript
import { buildChildrenMap, hasChildren, isRootCard } from '../utils/cardTree.js';

const cardById = $derived(new Map(cards.map(c => [c.id, c])));
const childrenMap = $derived(buildChildrenMap(cards));
const allIds = $derived(new Set(cards.map(c => c.id)));

/** カードグループ表示 ON のときレーンに出すカード（ルートのみ）。OFF のときは全カード。 */
const laneCards = $derived(
    cardGroupDisplay ? cards.filter(c => isRootCard(c, allIds)) : cards
);
```

2-3. 配分関数に渡すカードを `cards` から `laneCards` に変更する（フラットモード・グループモード・階層モードすべて）。

```typescript
const cardMap = $derived(
    isGroupMode ? new Map() : distributeCards(laneCards, lanes, globalFilter)
);
// グループ系も同様に laneCards を渡す（0020 の分岐内の cards を laneCards に置換）
```

注意: `childrenMap` は **全カード `cards`** から作る（子を引くため）。配分に渡すのは `laneCards`。

2-4. `boardCtx` にメンバを実装する。

```typescript
get cardGroupDisplay() { return cardGroupDisplay; },
get expandedIds() { return expandedIds; },
get focusedCardId() { return focusedCardId; },
getChildCards(id) { return childrenMap.get(id) ?? []; },
getCard(id) { return cardById.get(id); },
toggleExpand(id) {
    const next = new Set(expandedIds);
    if (next.has(id)) {
        next.delete(id);
    } else {
        next.add(id);
        focusedCardId = id; // 展開した新規生成カードをフォーカス（詳細は 0026）
    }
    expandedIds = next;
},
setFocusedCard(id) { focusedCardId = id; },
focusCardGroup(id) {
    const el = boardEl?.querySelector(`[data-card-group-id="${id}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
},
```

2-5. ツールバー（0020 の hierarchy コントロールの隣、グループコンボの右）に追加する。

```svelte
<label class="kanban-groupby-label kanban-cardgroup-label">
    <input type="checkbox" checked={cardGroupDisplay} onchange={handleCardGroupDisplay} />
    カードグループ
</label>
{#if cardGroupDisplay}
    <button class="kanban-cardgroup-btn" onclick={expandAll}>全展開</button>
    <button class="kanban-cardgroup-btn" onclick={collapseAll}>全集約</button>
{/if}
```

```typescript
function handleCardGroupDisplay(e: Event) {
    cardGroupDisplay = (e.target as HTMLInputElement).checked;
    if (!cardGroupDisplay) { expandedIds = new Set(); focusedCardId = undefined; }
    onConfigChange?.({ config: { ...currentConfig, cardGroupDisplay } });
}
function expandAll() {
    const next = new Set<string>();
    for (const c of cards) if (hasChildren(c, childrenMap)) next.add(c.id);
    expandedIds = next;
}
function collapseAll() {
    expandedIds = new Set();
    focusedCardId = undefined;
}
```

2-6. `currentConfig` に `cardGroupDisplay` を含める。

2-7. CSS を追加する。

```css
.kanban-cardgroup-label { display: flex; align-items: center; gap: 3px; }
.kanban-cardgroup-btn {
    padding: 3px 8px; border-radius: 6px; font-size: 0.75rem; cursor: pointer;
    border: 1px solid var(--kanban-toolbar-border, #e2e8f0);
    background: var(--kanban-btn-bg, #f1f5f9); color: var(--kanban-text-secondary, #64748b);
}
```

### 3. 注意点

- レーン配分に `laneCards` を使うことで、子カードはレーンに出なくなる（BR-022）。子カードは 0024・0025 でカードグループ内に描画する。
- `getChildCards` / `getCard` / `expandedIds` / `focusedCardId` は 0024〜0026 が参照する公開 API。本 Issue で確定する。
- 既存の DnD・フィルタ・グループ表示が `laneCards` 切り替えで壊れないことを確認する（OFF 時は従来どおり全カード）。

---

## 完了条件 / 検証

- 「カードグループ」チェック ON で、レーンからサブカード（親を持つカード）が消え、ルートカードのみ残る。
- 「全展開」「全集約」ボタンが ON のときだけ現れる（描画反映は 0024 以降だが、`expandedIds` が更新されることを確認）。
- OFF に戻すと全カードがレーンに戻る。
- `npm run test:function` 通過、`npm run build` 成功。

---

## TODO

* [x] project/issues/0023-...md 作成
* [x] boardContext.ts — cardGroupDisplay / expandedIds / focusedCardId / getChildCards / getCard / toggleExpand / setFocusedCard / focusCardGroup（0022 の affiliationFor と合わせて完成）
* [x] KanbanBoard.svelte — 状態・childrenMap/rootCards・配分を rootCards に・boardCtx 実装・ツールバー UI・ハンドラ（handleCardGroupDisplay で OFF 時状態クリア・collapseAll で focusedCardId クリア を追加）
* [x] npm run test:function 通過確認
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。中止 0018 の基盤部分を再起票。kaisou_my_idea_3/4 の「非ルートカード非表示」「全展開/全集約」「フォーカス状態」を統合。
* 2026-06-30 — 実装完了。状態管理・ツールバー・ルートカード絞り込みは既実装済みで、不足していた `handleCardGroupDisplay` OFF 時の状態クリアと `collapseAll` の `focusedCardId` クリアを追加。全テスト (134) 通過・ビルド成功。

## History

### 2026-06-30

- User Instruction:
  - issue-0023 を実装する。

- Change:
  - `KanbanBoard.svelte` — `handleCardGroupDisplay` で OFF 時に `expandedIds` と `focusedCardId` をクリア。`collapseAll` で `focusedCardId` をクリア。
  - `boardContext.ts` — `affiliationFor`（0022）を追加したことで BoardContext 型が issue 0023 の最終形に到達。

- Rationale:
  - cardGroupDisplay を OFF にしたとき展開・フォーカス状態が残ると、次回 ON 時に不整合が生じるため仕様通りクリアする。
