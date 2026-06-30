id: 0018
title: カードグループ表示機能
status: cancelled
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
markdown のタスクは「タスクの下にサブタスク、そのまた下にサブサブタスク」というネスト構造を持つ。Issue 0017 でカードに `parentId`（親カードの id）を持たせられるようにしたが、現状のカンバンはこの親子関係を一切表示しない。利用者は「あるタスクにぶら下がる子タスク群」をその場で開いて確認したい。

**何を実装するか**:
「カードグループ表示」という表示モードを追加する。これを ON にすると、子カードを持つカードに展開ボタン（■）が出る。押すと、その子カードたちが親カードのすぐ下に「カードグループ」という1つのブロックとしてインライン展開される。展開先でも、さらに子を持つカードは同じように展開できる（ネスト）。
あわせて、各カードの先頭に「自分がどのセクション/ユニットに属しているか」を小さく参考表示し、展開したグループから親へ戻る導線（親グループへのフォーカス、×での集約）と、「全展開」「全集約」ボタンを用意する。

**この Issue のゴール**:
カード親子ツリーの構築ユーティリティと、展開／集約の表示・ナビゲーション UI を完成させる。

**この Issue でやらないこと**:
markdown 解析、カードデータの変更（展開状態はライブラリ内のローカル状態として保持し、カード自体は書き換えない）。

**前提**: Issue 0017（`hierarchy` / `parentId` のデータモデル）完了後に着手する。

---

## Status

cancelled（中止）

本 Issue は Issue 0019〜0027 に再構成された。実装方針が要求と乖離したため中止する。
本 Issue のカードグループ表示の範囲は Issue 0021〜0027 に引き継がれる。

---

## Summary

サブカードを親カードの直下にインライン展開し、カードグループとして表示する機能を導入する。
展開・集約、所属階層の参照表示、親カードグループへのフォーカス、全展開・全集約を提供する。
本 Issue は表示とナビゲーションを範囲とし、データモデルは Issue 0017 に依存する。

---

## Current Direction

- `KanbanBoardConfig` に `cardGroupDisplay?: boolean` を追加する。
- `parentId` からカード親子ツリーを構築するユーティリティを新設する。
- 展開状態（展開中カード ID の集合）は `KanbanBoard` のローカル状態で保持し、`BOARD_CONTEXT_KEY` 経由でカードへ供給する。カードデータは変更しない。
- カードにサブカードがある場合のみ展開・集約ボタンを表示し、展開と集約で別アイコンを使う。
- 対応 spec: hierarchy-and-card-group.spec.md（BR-010〜BR-018）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/models/board.ts

`KanbanBoardConfig` に追加する。

```typescript
/** カードグループ表示（サブカードのインライン展開）を有効にするか。既定 false。 */
cardGroupDisplay?: boolean;
```

### 2. src/lib/utils/cardTree.ts（新規）

`parentId` ベースのツリーユーティリティを新設する。

```typescript
import type { CardData } from '../models/card.js';

/** 親 id → 直接の子カード配列 のマップを作る。parentId 未設定/不在は最上位扱い。 */
export function buildChildrenMap(cards: CardData[]): Map<string | undefined, CardData[]> {
    const ids = new Set(cards.map(c => c.id));
    const map = new Map<string | undefined, CardData[]>();
    for (const card of cards) {
        // 親が存在しない parentId は最上位扱い（spec EDGE）
        const key = (card.parentId && ids.has(card.parentId)) ? card.parentId : undefined;
        if (!map.has(key)) map.set(key, []);
        map.get(key)!.push(card);
    }
    return map;
}

/** card が子カードを持つか。 */
export function hasChildren(card: CardData, childrenMap: Map<string | undefined, CardData[]>): boolean {
    return (childrenMap.get(card.id)?.length ?? 0) > 0;
}

/** card の直接の子カード配列。 */
export function getChildren(card: CardData, childrenMap: Map<string | undefined, CardData[]>): CardData[] {
    return childrenMap.get(card.id) ?? [];
}

/** card の所属段ラベル（階層パスの name を階層順に並べた配列）。無ければ空配列。 */
export function getAffiliationLabels(card: CardData): string[] {
    return (card.hierarchy ?? []).map(seg => seg.name);
}
```

### 3. src/lib/context/boardContext.ts

`BoardContext` を拡張する。`KanbanCard` / `KanbanCardGroup` が参照する。

```typescript
export type BoardContext = {
    readonly tooltipDelay: number;
    /** カードグループ表示が有効か。 */
    readonly cardGroupDisplay: boolean;
    /** 展開中カード ID 集合（読み取り用）。 */
    readonly expandedIds: Set<string>;
    /** カードの展開/集約をトグルする。 */
    toggleExpand(cardId: string): void;
    /** 指定カードグループへフォーカス（スクロール）する。 */
    focusCardGroup(cardId: string): void;
};
```

### 4. src/lib/components/KanbanBoard.svelte

4-1. ローカル状態を追加する。

```typescript
let cardGroupDisplay = $state<boolean>(config.cardGroupDisplay ?? false);
let expandedIds = $state<Set<string>>(new Set());
```

4-2. `boardCtx`（50〜53 行）にカードグループ関連を追加する。`expandedIds` はゲッターで公開し、toggle は新しい Set を代入してリアクティブにする。

```typescript
const boardCtx: BoardContext = {
    get tooltipDelay() { return tooltipDelay; },
    get cardGroupDisplay() { return cardGroupDisplay; },
    get expandedIds() { return expandedIds; },
    toggleExpand(id) {
        const next = new Set(expandedIds);
        next.has(id) ? next.delete(id) : next.add(id);
        expandedIds = next;
    },
    focusCardGroup(id) {
        const el = boardEl?.querySelector(`[data-card-group-id="${id}"]`);
        el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    },
};
```

4-3. 派生値を追加する。

```typescript
import { buildChildrenMap, hasChildren } from '../utils/cardTree.js';
const childrenMap = $derived(buildChildrenMap(cards));
```

4-4. ツールバーのグループコンボ右（Issue 0017 で追加する hierarchy コントロールの隣）に「カードグループ」チェックと「全展開」「全集約」を追加する。

```svelte
<label class="kanban-groupby-label">
    <input type="checkbox" checked={cardGroupDisplay} onchange={handleCardGroupDisplay} />
    カードグループ
</label>
{#if cardGroupDisplay}
    <button class="depth-btn" onclick={expandAll}>全展開</button>
    <button class="depth-btn" onclick={collapseAll}>全集約</button>
{/if}
```

```typescript
function handleCardGroupDisplay(e: Event) {
    cardGroupDisplay = (e.target as HTMLInputElement).checked;
    onConfigChange?.({ config: { ...currentConfig, cardGroupDisplay } });
}
function expandAll() {
    const next = new Set<string>();
    for (const c of cards) if (hasChildren(c, childrenMap)) next.add(c.id);
    expandedIds = next;
}
function collapseAll() {
    expandedIds = new Set();
}
```

4-5. `currentConfig` に `cardGroupDisplay` を加える。

### 5. src/lib/components/KanbanCard.svelte

5-1. context から `cardGroupDisplay` / `expandedIds` / `childrenMap` 相当を取得する。childrenMap はカード単位で渡すのが重いので、props で「子の有無」と「子カード配列」を受け取る方式にする。`KanbanLane`→`KanbanCard` へ props 追加:

```typescript
type Props = {
    card: CardData;
    cardSnippet?: Snippet<[CardData]>;
    sourceLaneId: string;
    groupId?: string;
    /** このカードの直接の子カード（カードグループ表示用）。 */
    childCards?: CardData[];
};
```

5-2. カード本体の上に「所属段ラベル行」を追加する（spec BR-014/015、EDGE 右詰め）。

```svelte
{#if affiliationLabels.length > 0}
    <div class="kanban-card-affiliation" title={affiliationLabels.join(' / ')}>
        {affiliationLabels.join(' › ')}
    </div>
{/if}
```

CSS: `font-size: 0.66rem; color: var(--kanban-text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; direction: rtl; text-align: right;`（はみ出し時に右詰めで先頭が隠れる）。`affiliationLabels = getAffiliationLabels(card)`。

5-3. サブカードがある場合（`cardGroupDisplay && childCards.length > 0`）、展開/集約ボタンを表示する（spec BR-010）。

```svelte
{#if boardCtx?.cardGroupDisplay && (childCards?.length ?? 0) > 0}
    <button class="kanban-card-expand" onclick={(e) => { e.stopPropagation(); boardCtx.toggleExpand(card.id); }}>
        {isExpanded ? '▾' : '▸'}
    </button>
{/if}
```

`isExpanded = boardCtx?.expandedIds.has(card.id) ?? false`。展開中は `.kanban-card--expanded`（暫定 `text-decoration: underline;`）を付ける（spec BR-013）。
展開中にカード名がクリックされたら `boardCtx.focusCardGroup(card.id)` を呼ぶ（spec BR-018）。pointerdown の DnD と競合しないよう、name 要素は別 onclick + stopPropagation にする。

5-4. 展開中なら、このカードの直下に `KanbanCardGroup` を描画する。

```svelte
{#if boardCtx?.cardGroupDisplay && isExpanded && (childCards?.length ?? 0) > 0}
    <KanbanCardGroup parentCard={card} cards={childCards} {cardSnippet} />
{/if}
```

### 6. src/lib/components/KanbanCardGroup.svelte（新規）

展開されたカードグループブロックを描画する（spec BR-012, BR-016, BR-017）。

- props: `parentCard: CardData`、`cards: CardData[]`（直接の子）、`cardSnippet?`。
- ルート要素に `data-card-group-id={parentCard.id}`（focusCardGroup のスクロール先）。
- 先頭行: `parentCard` の所属段ラベルを参照表示（BR-014）。
- 親あり（`parentCard.parentId` が存在）の場合、2 行目に親カードグループへの参照を表示し、クリックで `boardCtx.focusCardGroup(parentCard.parentId)`（BR-016/017）。集約ボタンは「×」とし、クリックで `boardCtx.toggleExpand(parentCard.id)`（集約）してから親へフォーカス。
- 各子カードを 1 行で描画する。子カードの status を `getContext` 経由ではなくフィールド `card.status` から読み、ラウンド長方形のタグ（`.kanban-status-tag { border-radius: 10px; padding: 1px 8px; font-size: 0.7rem; }`）で表示する。
- 子カードがさらに子を持つ場合は展開/集約ボタンを表示し、KanbanCardGroup を再帰描画する（context の childrenMap が必要なので、childrenMap を context 経由で公開するか、KanbanBoard から再帰的に childCards を解決して渡す。実装は context に `getChildCards(id): CardData[]` を追加する方式を推奨）。
- 枠線・背景で「展開されたカードグループ」とわかる装飾（`border: 1px solid var(--kanban-accent); background: var(--kanban-filter-active-bg); border-radius: 6px;`）。

context 追加（boardContext.ts）:

```typescript
/** カード id から直接の子カード配列を返す。 */
getChildCards(cardId: string): CardData[];
```

KanbanBoard 側で `getChildCards: (id) => childrenMap.get(id) ?? []` を実装する。

### 7. KanbanLane.svelte

各カードを描画する箇所で、`childCards={getChildCardsFromContext(card.id)}` を `KanbanCard` に渡す。最上位カードのみを描画対象にするかは要検討だが、本 Issue では「レーンには全カードを従来通り表示し、展開は親カード行の下に追加表示する」方針とする（フラット表示を壊さない）。

### 8. エクスポート

- `src/index.ts` Components 節に `KanbanCardGroup` を追加。
- Utils 節に `buildChildrenMap` 等（cardTree.ts）を追加。

### 9. demo/sampleData.ts

`parentId` を持つサブカードを最低 1 グループ分追加する。例: 親 `agm-002` の子として `agm-002-a`（status 付き）、さらにその子 `agm-002-a-1` を追加し、ネスト展開を確認できるようにする。各カードに `hierarchy` も付ける。

### 10. テスト

10-1. tests/unit/cardTree.test.ts（新規）:
- `buildChildrenMap`: 親子が正しくマップされる。存在しない parentId は最上位扱い（EDGE）。
- `hasChildren` / `getChildren` / `getAffiliationLabels` の基本ケース。

10-2. tests/e2e/（新規 or 既存に追加）:
- カードグループ表示 ON → 親カードに展開ボタンが出る。
- 展開 → 子カードがカードグループとして表示される。
- 集約（×）→ カードグループが消える。
- 全展開 → サブカードを持つ全カードが展開される。
- 全集約 → すべて集約される。

---

## 修正仕様（実装確認後に追加・2026-06-30）

`kaisou_my_idea_2.md` の指示と、実装確認で見つかった `kaisou_my_idea.md` とのズレを反映する。
対象ファイル: `src/lib/components/KanbanCardGroup.svelte`、`src/lib/components/KanbanCard.svelte`、`src/lib/context/boardContext.ts`。

### 修正 0018-1: カードグループを「1 枚のカード」として表現する

**根拠**: `kaisou_my_idea_2.md`「カードグループはあくまでカードの１つで、内容がタイトルの他に配下のカード情報も表示する」「カードグループ表示が ON の時、そのカードにサブカードがある場合は、そのカードにサブカードを表示してください（カードグループとして表示。上層の無いルートのカードグループのようなイメージ）」。

**現状**: `KanbanCardGroup.svelte` が青背景＋専用ヘッダー（所属行・親参照・×）を持つ独立ブロックとして描画され、通常カードと見た目が大きく異なる。

**修正内容**:
- カードグループは通常カード（`.kanban-card` と同じ見た目）として描画する。すなわち「カードのタイトル」＋「配下カード（サブカード）の一覧」を 1 枚のカードの中に内包表示する。
- 専用の青いヘッダーブロックは廃止する。所属段ラベル・親参照・集約ボタンはカード内の要素として配置する（修正 0018-3 の配色方針に従う）。
- カードグループの先頭にはそのカード自身のタイトルを表示し、その下に配下カード一覧を表示する。

### 修正 0018-2: サブ／サブサブの展開はネストせずカードとして表示する

**根拠**: `kaisou_my_idea_2.md`「サブ、サブサブの展開ですが、カードグループはカードの一種なので、内部にネスト表示ではなくカードとしてほかのカードと同じように表示してください」、および `kaisou_my_idea.md`「タスクAの方を押すと、サブaとサブbが新たなカードグループとして表示される」。

**現状**: `KanbanCardGroup.svelte` が展開された子を `row-wrap` 内で `<KanbanCardGroup depth={depth+1}>` として**内部に再帰ネスト**し、インデントが深くなる。

**修正内容**:
- 内部ネスト描画（`row-wrap` 内の再帰 `KanbanCardGroup` と `depth` によるインデント）を廃止する。
- 子カードを展開した場合は、その子カードグループを**同一レーン内のフラットな兄弟ブロック**として描画する（「上層の無いルートのカードグループ」イメージ）。深さによる字下げはしない。
- 親子間の移動はナビゲーション（修正 0018-5 の親参照・カード名クリックでのフォーカス）で行う。
- 実装方針: レーン描画側（`KanbanLane.svelte` または `KanbanBoard.svelte`）で「展開中かつサブカードを持つ全カード」のカードグループブロックを、対象レーンに属するものだけフラットに列挙して描画する。`KanbanCardGroup` は再帰描画props（`depth`）を持たない単層コンポーネントにする。

### 修正 0018-3: カードグループの配色はカードと同一・枠線のみ点線にする

**根拠**: `kaisou_my_idea_2.md`「配色は同じで枠線を点線にしてください」。

**現状**: `border: 1px solid var(--kanban-accent)` ＋ `background: var(--kanban-filter-active-bg)`（青系）で、カードと配色が異なる。

**修正内容**:
- 背景・文字色は通常カード（`.kanban-card`）と同じ CSS 変数を使う。
- 枠線のみ点線にする（例: `border: 1px dashed var(--kanban-card-border)`）。
- ヘッダーの `color-mix` による青系背景・下線等の専用装飾を削除する。

### 修正 0018-4: サブカードのステータスをサブカード名の左に表示する

**根拠**: `kaisou_my_idea_2.md`「サブカードのステータスはサブカード名の左に表示してください」。

**現状**: `.kanban-card-group-row` で `id → title → status` の順に並び、ステータスタグが名前の右にある。

**修正内容**: 各サブカード行で `.kanban-status-tag` をサブカード名（`.kanban-card-group-title`）の**左**に配置する。ステータスタグはラウンド長方形のまま（既存スタイル流用）。

### 修正 0018-5: 親参照は親カードのタイトルを表示する

**根拠**: `kaisou_my_idea.md`「２行目には自分の属するカードグループが表示される。この文字を押すと親カードグループがフォーカスされる」。

**現状**: 固定文言「↑ 親グループを表示」を表示している（親カードの名前ではない）。

**修正内容**:
- 親を持つカードグループは、親カードの**タイトル**（`parentCard.parentId` のカードの `title`）を参照テキストとして表示する。
- クリックで `focusCardGroup(親id)` を呼ぶ（既存どおり）。親カードのタイトル解決のため、`boardContext.ts` に `getCardTitle(cardId: string): string`（または親カード自体を返す `getCard(cardId)`）を追加し、`KanbanBoard` 側で実装する。
- 集約（×）ボタンは現状どおり「集約 → 親へフォーカス」。

### 修正 0018-6: 展開ボタンをカードタイトル右端・タイトル高さの約 80% にする

**根拠**: `kaisou_my_idea_2.md`「サブカードの展開ボタンは、カードタイトルの右端にしてください。また、もっと押しやすいようにカードタイトルの高さの 80% くらいの大きさにしてください」。

**現状**: `KanbanCard.svelte` の `.kanban-card-expand` が `position: absolute; top: 6px; right: 8px; font-size: 0.8rem` で小さく、カード右上角に固定されている。

**修正内容**:
- 展開ボタンをカードタイトル行の**右端**に配置する（タイトルと同じ行のインラインフレックスで右寄せ）。`position: absolute` をやめ、タイトル行のフレックスコンテナの末尾要素にする。
- ボタンの高さ・フォントサイズをカードタイトルの文字高の約 80%（`height: 0.8em` 相当、クリック領域は最低 16px 程度確保）にし、押しやすくする。
- `onpointerdown` で `stopPropagation`（DnD 競合回避）は維持する。

### 修正 0018-7: 所属段ラベルは収まれば左揃え・溢れたら先頭「…」付き右揃え

**根拠**: `kaisou_my_idea_2.md`「カード幅に収まる場合は左揃え、収まらない場合は『...』を左に足して右揃えにしてください（左揃えで右の見切れる部分を...にする逆バージョン）」。

**現状**: `.kanban-card-affiliation` が常に `direction: rtl; text-align: right`（常時右揃え・先頭省略）で、収まる場合も右揃えになる。`KanbanCardGroup.svelte` の `.kanban-card-group-affiliation` は逆に常時左揃え・末尾省略。

**修正内容（KanbanCard / KanbanCardGroup 両方の所属段ラベルに適用）**:
- 既定は左揃え・末尾省略なし。
- 溢れる場合のみ、先頭に「…」を付けて右揃え（末尾＝最下層の所属が見える）にする。
- 実装方針: 要素を `bind:this` で参照し、`$effect` で `el.scrollWidth > el.clientWidth` を判定して `.is-overflow` クラスをトグルする。`.is-overflow` のとき `direction: rtl; text-align: right; text-overflow: ellipsis`（先頭側が「…」で省略される）を適用する。溢れない場合は `direction: ltr; text-align: left`。
- ラベル区切りは現状の `›`（U+203A）を維持する。

### 修正 0018-8: 展開装飾は暫定で下線にする（任意・要確認）

**根拠**: `kaisou_my_idea.md`「展開されているカードは展開されてるとわかるように装飾する（暫定で下線を引く）」。

**現状**: `.kanban-card--expanded` が `border-color` ＋ `box-shadow`（青枠）で装飾している。

**修正内容（要確認）**: 原案の暫定指定どおりカードタイトルに下線（`text-decoration: underline`）を付ける形に寄せる。現状の青枠装飾の方が好ましければこの項目はスキップしてよい。

---

## 修正仕様 第2弾（kaisou_my_idea_3.md 反映・2026-06-30）

`kaisou_my_idea_3.md` の指示を反映する。本弾は表示モデルを再設計するため、先行する 0018-1〜0018-3 を一部上書きする（下記で明記）。
対象ファイル: `src/lib/components/KanbanBoard.svelte`、`src/lib/components/KanbanCardGroup.svelte`、`src/lib/components/KanbanCard.svelte`、`src/lib/context/boardContext.ts`、`src/lib/components/KanbanLane.svelte`。

### 修正 0018-9: カードグループ表示 ON 時、非ルートカードをレーンから非表示にする

**根拠**: `kaisou_my_idea_3.md`「カードグループ表示になったら、ルートカード以外の『上位カードがあるカード』はすべて非表示にして」。

**現状**: `cardGroupDisplay` の ON/OFF にかかわらず、全カードがレーン配分に渡されており、子カードもレーンに表示される。

**修正内容**:
- `KanbanBoard.svelte` で `cardGroupDisplay` が ON のとき、レーン配分（`distributeCards` / `distributeCardsByGroup` / `distributeCardsByHierarchy`）に渡すカードを**ルートカードのみ**に絞る。
- ルートカード判定: `parentId` が未設定、または `parentId` が現在のカード集合に存在しないカード（`cardTree.ts` の `buildChildrenMap` の `undefined` キー相当）。
- 実装例:
  ```typescript
  const idSet = new Set(cards.map(c => c.id));
  const rootCards = $derived(
      cardGroupDisplay ? cards.filter(c => !(c.parentId && idSet.has(c.parentId))) : cards
  );
  ```
  以後、配分関数には `cards` の代わりに `rootCards` を渡す。`childrenMap` は従来どおり `cards` 全体から構築する（展開時に子を引くため）。
- OFF のときは従来どおり全カードを表示する。

### 修正 0018-10: 展開された子は「カード」として表示する（サブ有→カードグループ／サブ無→通常カード）

**根拠**: `kaisou_my_idea_3.md`「展開されたときに、自身にサブカードがある場合はカードグループ表示、ない場合は通常カード表示で表示して」。**0018-1/0018-2 を上書きする。**

**現状**: `KanbanCardGroup.svelte` は子カードを「行（`.kanban-card-group-row`）」として描画しており、子がサブカードを持っていても展開で何も生成されない。

**修正内容**:
- `KanbanCardGroup.svelte` の子描画を「行」から `KanbanCard` の再利用に変更する。各子カードを `<KanbanCard card={child} childCards={getChildCards(child.id)} sourceLaneId=... />` として描画する。
- これにより、子がサブカードを持てば `KanbanCard` 側の展開ボタン → 展開で `KanbanCardGroup` が生成される既存フローがそのまま再帰利用され、「サブ有→カードグループ／サブ無→通常カード」が自然に成立する。
- カードグループブロックの先頭にはそのグループ（親カード）自身のタイトルを表示する（既存 `.kanban-card-group-title` を維持）。
- ステータスを名前の左に出す要件（0018-4）は、`KanbanCard` の既定表示でも踏襲する。子カード表示が冗長にならないよう、カードグループ内の子 `KanbanCard` はコンパクト表示（id・タイトル・ステータスタグのみ、ステータスはタイトル左）にする。`KanbanCard` に `compact?: boolean` prop を追加して切り替える。

### 修正 0018-11: 枠線ルール（ルートは実線／生成カード・カードグループは間隔広め・約2倍太の点線）

**根拠**: `kaisou_my_idea_3.md`「カードグループのルートカードについては枠線を点線にしないで」「ルートから展開されたカードおよびカードグループの枠線は点線にして。点線はもっと間隔を広げて２倍くらい太線にして」。**0018-3 を上書きする。**

**現状**: `.kanban-card-group` がルートも含め一律 `border: 1px dashed`。

**修正内容**:
- **ルート**（レーン直下に表示される最上位カード／カードグループ。`parentId` 無し）: 通常カードと同じ**実線** `border: 1px solid var(--kanban-card-border)`。
- **展開により生成された子カード・子カードグループ**: 点線にする。`border-style: dashed`、太さは通常の約2倍（`border-width: 2px`）、dash 間隔を広げる。
  - CSS の `dashed` は dash 間隔を直接指定できないため、間隔を広げるには `border-image` を使う。実装方針: まず `border: 2px dashed var(--kanban-card-border)` で実装し、間隔調整が必要なら `border-image: repeating-linear-gradient(...)` または `outline` + 疑似要素で太く間隔の広い破線を描く。
- 区別のため、生成された要素に `.kanban-card--generated` / `.kanban-card-group--generated` クラス（または `generated` prop）を付与する。`KanbanCardGroup` から描画する子 `KanbanCard`、および展開で生成される子 `KanbanCardGroup` に付ける。レーン直下のルートには付けない。

### 修正 0018-12: 新規生成カードのフォーカス強調＋スクロール（枠3倍）、フォーカスが外れたら解除

**根拠**: `kaisou_my_idea_3.md`「展開され新規生成されたカードの枠線の太さを通常の３倍にしフォーカスして、スクロールもそこに合わせるようにして。フォーカスはずれたら通常の表示に戻して」。「フォーカスの方法は…目的が同じであれば別の方法でも OK」。

**目的**: 表示カードが多いとき、展開で新規生成されたカードの位置を見失わないようにする。

**修正内容**:
- `boardContext.ts` に `focusedCardId` 状態を追加する。
  ```typescript
  readonly focusedCardId: string | undefined;
  setFocusedCard(cardId: string | undefined): void;
  ```
- `toggleExpand` で**展開（add）**したとき、新規生成カード（= 展開対象 id）を `setFocusedCard(id)` する。集約時はクリアする。
- 生成カード要素（`KanbanCardGroup` ルート、または生成された子 `KanbanCard`）に `tabindex="-1"` を付け、マウント／`focusedCardId` 一致時に `el.focus()` ＋ `el.scrollIntoView({ behavior: 'smooth', block: 'nearest' })` を実行する（`$effect` 内）。
- `focusedCardId` に一致する要素へ `.kanban-card--focused` を付け、**枠線を通常の3倍**（`border-width: 3px` 相当）にする。または `outline` で代替してよい。
- フォーカスが外れたら（`onblur`、または `focusedCardId` が変わったら）通常表示へ戻す。`onblur` で `setFocusedCard(undefined)` を呼ぶ実装でよい。
- ベストプラクティス補足: ネイティブ `focus()` + `:focus-visible` ／ `blur` での解除で目的を満たすなら、その方式を採用してよい（指示で許容）。

### 修正 0018-13: ×（集約）押下時に親カードにもフォーカスする

**根拠**: `kaisou_my_idea_3.md`「展開されたカードの×ボタンが押されたら、上記フォーカスを親カードにも行って」。

**現状**: `KanbanCardGroup.handleClose` は集約後に `focusCardGroup(親id)`（スクロールのみ）を呼ぶ。

**修正内容**:
- `handleClose` で集約後、親がある場合は `setFocusedCard(親id)` ＋ `focusCardGroup(親id)` を呼び、親カードを 0018-12 と同じフォーカス強調（枠3倍）＋スクロール対象にする。
- 親が無い（ルート）場合はフォーカスを解除する（`setFocusedCard(undefined)`）。

---

## TODO

* [x] project/issues/0018-...md 作成
* [x] src/lib/models/board.ts — cardGroupDisplay 追加
* [x] src/lib/utils/cardTree.ts — 新規（buildChildrenMap / hasChildren / getChildren / getAffiliationLabels）
* [x] src/lib/context/boardContext.ts — cardGroupDisplay / expandedIds / toggleExpand / focusCardGroup / getChildCards 追加
* [x] src/lib/components/KanbanCard.svelte — 所属段行・展開ボタン・展開装飾・KanbanCardGroup 描画
* [x] src/lib/components/KanbanCardGroup.svelte — 新規
* [x] src/lib/components/KanbanLane.svelte — childCards を KanbanCard へ渡す
* [x] src/lib/components/KanbanBoard.svelte — カードグループチェック・全展開/全集約・展開状態・boardCtx 拡張
* [x] src/lib/components/index.ts / src/index.ts — エクスポート追加
* [x] demo/sampleData.ts — parentId 付きサブカード追加
* [x] tests/unit/cardTree.test.ts — 追加
* [x] tests/e2e/ — 展開/集約/全展開/全集約の E2E 追加
* [x] npm run test:function 通過確認
* [x] npm run test:e2e 通過確認
* [x] npm run build 成功確認

### 修正仕様 TODO（2026-06-30 追加）

### 修正仕様 第2弾 TODO（kaisou_my_idea_3.md・2026-06-30 追加）

* [x] 修正 0018-9: カードグループ表示 ON 時、非ルートカードをレーンから非表示（KanbanBoard）
* [x] 修正 0018-10: 展開された子を KanbanCard として表示（サブ有→カードグループ／サブ無→通常カード）。0018-1/0018-2 を上書き
* [x] 修正 0018-11: 枠線ルール（ルート実線／生成カードは間隔広め約2倍太の点線）。0018-3 を上書き
* [x] 修正 0018-12: 新規生成カードのフォーカス強調（枠3倍）＋スクロール、外れたら解除（boardContext に focusedCardId）
* [x] 修正 0018-13: ×押下時に親カードへフォーカス
* [x] npm run test:function 通過確認（第2弾後）
* [ ] npm run test:e2e 通過確認（第2弾後）
* [x] npm run build 成功確認（第2弾後）

### 修正仕様 第1弾 TODO（2026-06-30 追加）

* [x] 修正 0018-1: カードグループを 1 枚のカードとして表現（配下カードを内包）
* [x] 修正 0018-2: サブ／サブサブ展開をネストせずフラットなカードグループとして表示
* [x] 修正 0018-3: カードグループの配色はカードと同一・枠線のみ点線
* [x] 修正 0018-4: サブカードのステータスをサブカード名の左に表示
* [x] 修正 0018-5: 親参照に親カードのタイトルを表示（boardContext に getCard 追加）
* [x] 修正 0018-6: 展開ボタンをタイトル右端・タイトル高さ約 80%
* [x] 修正 0018-7: 所属段ラベルを収まれば左揃え・溢れたら先頭「…」付き右揃え
* [x] 修正 0018-8: 展開装飾を暫定で下線にする
* [x] npm run test:function 通過確認（修正後）
* [ ] npm run test:e2e 通過確認（修正後）
* [x] npm run build 成功確認（修正後）

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。project/plan/kaisou_my_idea.md の「カードグループ表示機能」を整理。
  データモデル（hierarchy / parentId）は Issue 0017 に依存するため、0017 完了後に着手する。
  表示状態（展開集合）はライブラリ内ローカルステートで保持し、カードデータは変更しない（ステートレス方針を維持）。
* 2026-06-30 — Haiku でも実装できるよう「実装仕様（詳細）」節を追加し、新規ファイル・型・関数シグネチャ・対象行・テスト項目を明記。冒頭に人間向けの「背景と目的」節を追加。
* 2026-06-30 — kaisou_my_idea_2.md の指示と、実装確認で判明した kaisou_my_idea.md とのズレを `## 修正仕様`（0018-1〜0018-8）として追加。未対応のため status を closed → open に戻した。
  主な変更方針: カードグループ＝カード化、展開のフラット化（非ネスト）、配色はカード同一＋点線枠、ステータスを名前左、親参照に親タイトル、展開ボタンをタイトル右端で拡大、所属段ラベルの可変アライン。
* 2026-06-30 — kaisou_my_idea_3.md を反映し `## 修正仕様 第2弾`（0018-9〜0018-13）を追加。表示モデルを再設計（非ルートカードの非表示・展開された子をカードとして表示・枠線ルール変更・新規生成カードのフォーカス強調）。0018-1/0018-2/0018-3 の一部を上書き。未対応のため status を closed → open に戻した。
* 2026-06-30 — ユーザー指示により本 Issue を中止（cancelled）。要求との乖離が大きく、`kaisou_my_idea.md` 再精読＋`kaisou_my_idea_4.md` を反映して Issue 0021〜0027 へ細分化して再起票する。既存実装コードは再実装の出発点として活用する。
