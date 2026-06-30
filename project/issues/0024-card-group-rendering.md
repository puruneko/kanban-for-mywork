id: 0024
title: カードグループの描画（カード＝グループ・サブカード一覧・SVGアイコン・×位置・親ナビ）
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
サブカードを持つカードを「カードグループ」として、中身（サブカード一覧）まで見せたい。これがこの機能の中心。今の実装は、ルートのカードグループがサブカード一覧を出していない・×ボタンの位置が違う・アイコンが分かりにくい、といった問題がある。

**何を実装するか**:
①サブカードを持つカードは、展開すると「カードグループ」（所属段＋タイトル＋サブカード一覧）として表示する。ルートも必ず一覧を出す。②サブカードのステータスは名前の左。③展開/集約・×は意味の分かるフリー SVG アイコン。④×ボタンと展開トグルはタイトルと同じ行の右端。⑤親を持つカードグループは「親カードグループへ移動」できる参照を出す。

**この Issue のゴール**:
カードグループ 1 個の見た目（収まった状態・展開状態・親ありの状態）が仕様どおりになること。「どこに生成・配置するか／フォーカス」は 0025・0026。

**この Issue でやらないこと**:
展開された子の新規生成・配置・再帰（0025）、フォーカス枠・点線枠（0026）。

---

## Status

open

---

## Summary

サブカードを持つカードを、展開時にカードグループ（所属段・タイトル・サブカード一覧）として描画する。
ルートカードグループも一覧を必ず表示する。ステータスは名前左、操作は SVG アイコン、×と展開トグルはタイトル行右端、親ありは親参照行を出す。
対応 spec: hierarchy-and-card-group.spec.md（BR-019〜BR-024・BR-026〜BR-031・BR-033）。

---

## 依存関係

- 先行 Issue: 0021（カード既定描画）、0022（所属段 CardAffiliation）、0023（context API・展開状態）。
- 後続 Issue: 0025（生成・配置・再帰）、0026（フォーカス・枠線装飾）。

---

## 用語と表示モデル（重要）

カードグループ表示が ON のとき、サブカードを持つカードは次の 2 状態を取る。

- **集約状態（collapsed）**: 通常カードとして表示（所属段＋タイトル）。タイトル行の右端に「展開」アイコン。
- **展開状態（expanded）**: カードグループとして表示。所属段＋タイトル行（右端に「集約」アイコン、子カードグループなら「×」も）＋サブカード一覧。タイトルに下線（展開中の装飾。BR-033）。

サブカード一覧の各行: `[ステータスタグ] サブカード名 [展開アイコン（そのサブカードに子がある場合のみ）]`。
ステータスタグは名前の**左**（BR-023）。展開アイコンはそのサブカードに子がある場合のみ（BR-024）。

サブカードを持たないカードは、ON でも通常カードのまま（アイコンなし。BR-019 相当）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. SVG アイコン（src/lib/components/icons.ts などに定数で持つか、各コンポーネントにインライン）

意味の分かるフリーアイコンをインライン SVG で用意する（外部依存なし）。推奨（Feather/Lucide 系のパス。ライセンス: MIT 相当のものを自前複製）:

- 展開（閉じている→開ける）: chevron-right `▸` 相当の SVG（`<polyline points="9 18 15 12 9 6">`）。
- 集約（開いている→閉じる）: chevron-down `▾` 相当（`<polyline points="6 9 12 15 18 9">`）。
- 閉じる（×）: x `<line x1=18 y1=6 x2=6 y2=18><line x1=6 y1=6 x2=18 y2=18>`。

各アイコンは `width/height` を親フォントに追従（`1em` 基準。展開トグルはタイトル高の約 80%）。`stroke="currentColor" fill="none" stroke-width="2"`。

実装方針: `src/lib/components/icons.ts` に SVG 文字列定数 or 小さな Svelte スニペットを定義し、KanbanCard / KanbanCardGroup から使う。

### 2. src/lib/components/KanbanCard.svelte（集約状態＋展開トグル）

`cardGroupDisplay` が ON かつ当カードがサブカードを持つ場合、タイトル行の右端に展開/集約トグルを出す。展開中は `<KanbanCardGroup>` を当カードの位置で描画する（具体的な配置・再帰は 0025 で確定。本 Issue では「展開中はカードグループ描画に切り替わる」構造を用意）。

```svelte
<script lang="ts">
    // 既存に追加
    const hasSub = $derived((boardCtx?.getChildCards(card.id) ?? []).length > 0);
    const showToggle = $derived((boardCtx?.cardGroupDisplay ?? false) && hasSub);
    const isExpanded = $derived(boardCtx?.expandedIds.has(card.id) ?? false);
</script>

<!-- タイトル行 -->
<div class="kanban-card-title-row">
    <span class="kanban-card-title" class:kanban-card-title--expanded={isExpanded}
          onclick={isExpanded ? (e) => { e.stopPropagation(); boardCtx?.focusCardGroup(card.id); } : undefined}>
        {card.title}
    </span>
    {#if showToggle}
        <button class="kanban-card-toggle"
                onpointerdown={(e) => e.stopPropagation()}
                onclick={(e) => { e.stopPropagation(); boardCtx?.toggleExpand(card.id); }}
                aria-label={isExpanded ? '集約' : '展開'} aria-expanded={isExpanded}>
            {@html isExpanded ? ICON_CHEVRON_DOWN : ICON_CHEVRON_RIGHT}
        </button>
    {/if}
</div>
```

CSS:

```css
.kanban-card-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.kanban-card-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kanban-card-title--expanded { text-decoration: underline; cursor: pointer; }   /* BR-033 */
.kanban-card-toggle {
    flex-shrink: 0; background: none; border: none; cursor: pointer; padding: 0;
    display: inline-flex; align-items: center; color: var(--kanban-accent, #3b82f6);
    width: 1em; height: 0.8em; /* タイトル高の約 80%（BR-026 配置・押しやすさ） */
}
.kanban-card-toggle svg { width: 100%; height: 100%; }
```

注記: 展開状態で KanbanCardGroup をどこに描くか（当カード直下 or レーン末尾の生成領域）は 0025 で確定する。本 Issue では「タイトル右端トグル」「展開中のタイトル下線」「展開中カード名クリックで focusCardGroup」を確定する。

### 3. src/lib/components/KanbanCardGroup.svelte（展開状態の本体）

カードグループ 1 個を描画する。**ルートも子も、必ず所属段・タイトル・サブカード一覧を表示する**（BR-021）。

props:

```typescript
type Props = {
    card: CardData;              // このカードグループの親カード（タスクA など）
    cardSnippet?: Snippet<[CardData]>;
    /** 生成された子カードグループか（枠線・フォーカスは 0026）。ルートは false。 */
    generated?: boolean;
};
const { card, cardSnippet, generated = false }: Props = $props();
const boardCtx = getContext<BoardContext>(BOARD_CONTEXT_KEY);
const subCards = $derived(boardCtx.getChildCards(card.id));
const hasParent = $derived(!!card.parentId && !!boardCtx.getCard(card.parentId));
const parentCard = $derived(card.parentId ? boardCtx.getCard(card.parentId) : undefined);
const parentTitle = $derived(parentCard ? (typeof parentCard.title === 'string' ? parentCard.title : parentCard.id) : '');
```

構造:

```svelte
<div class="kanban-card-group" class:kanban-card-group--generated={generated}
     data-card-group-id={card.id} tabindex="-1">

    <!-- 所属段（0022） -->
    <CardAffiliation labels={boardCtx.affiliationFor(card)} />

    <!-- 親ナビ行（子カードグループのみ。BR-029/030） -->
    {#if hasParent && card.parentId}
        {@const pid = card.parentId}
        <div class="kanban-card-group-parent-nav">
            <button class="kanban-card-group-parent-ref" onclick={() => boardCtx.focusCardGroup(pid)} title="親カードグループへ移動">
                ↑ {parentTitle}
            </button>
        </div>
    {/if}

    <!-- タイトル行（右端に集約トグル。子カードグループは × も。BR-026/031） -->
    <div class="kanban-card-group-title-row">
        <span class="kanban-card-group-title">{typeof card.title === 'string' ? card.title : card.id}</span>
        <div class="kanban-card-group-actions">
            {#if hasParent}
                <button class="kanban-card-group-close"
                        onclick={() => handleClose()} aria-label="閉じる">{@html ICON_X}</button>
            {:else}
                <button class="kanban-card-group-toggle"
                        onclick={() => boardCtx.toggleExpand(card.id)} aria-label="集約">{@html ICON_CHEVRON_DOWN}</button>
            {/if}
        </div>
    </div>

    <!-- サブカード一覧（BR-021/023/024） -->
    <div class="kanban-card-group-body">
        {#each subCards as sub (sub.id)}
            {@const subHasChild = boardCtx.getChildCards(sub.id).length > 0}
            {@const subExpanded = boardCtx.expandedIds.has(sub.id)}
            <div class="kanban-card-group-row" data-card-id={sub.id}>
                {#if typeof sub.status === 'string' && sub.status}
                    <span class="kanban-status-tag">{sub.status}</span>
                {/if}
                <span class="kanban-card-group-row-title" class:kanban-card-group-row-title--expanded={subExpanded}
                      onclick={subExpanded ? () => boardCtx.focusCardGroup(sub.id) : undefined}>
                    {typeof sub.title === 'string' ? sub.title : sub.id}
                </span>
                {#if subHasChild}
                    <button class="kanban-card-group-row-toggle"
                            onclick={() => boardCtx.toggleExpand(sub.id)}
                            aria-label={subExpanded ? '集約' : '展開'} aria-expanded={subExpanded}>
                        {@html subExpanded ? ICON_CHEVRON_DOWN : ICON_CHEVRON_RIGHT}
                    </button>
                {/if}
            </div>
        {/each}
    </div>
</div>

<script lang="ts">
    function handleClose() {
        boardCtx.toggleExpand(card.id);           // 集約
        if (card.parentId) boardCtx.focusCardGroup(card.parentId); // 親へフォーカス（0026 で setFocusedCard も）
    }
</script>
```

CSS（枠線の点線・フォーカスは 0026 で上書き。本 Issue では実線の通常カード見た目）:

```css
.kanban-card-group {
    background: var(--kanban-card-bg, #ffffff);
    border: 1px solid var(--kanban-card-border, #e2e8f0); /* ルートは実線。生成枠線は 0026 */
    border-radius: var(--kanban-card-radius, 6px);
    padding: var(--kanban-card-padding, 10px 12px);
    box-shadow: 0 1px 3px rgba(0,0,0,0.08);
    outline: none;
}
.kanban-card-group-parent-nav { margin-bottom: 4px; }
.kanban-card-group-parent-ref {
    background: none; border: none; cursor: pointer; padding: 0;
    color: var(--kanban-accent, #3b82f6); font-size: 0.72rem; text-decoration: underline;
    max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.kanban-card-group-title-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.kanban-card-group-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
.kanban-card-group-actions { display: flex; align-items: center; gap: 4px; flex-shrink: 0; }
.kanban-card-group-close, .kanban-card-group-toggle {
    background: none; border: none; cursor: pointer; padding: 0;
    display: inline-flex; align-items: center; width: 1em; height: 0.8em;
    color: var(--kanban-text-muted, #94a3b8);
}
.kanban-card-group-close:hover { color: var(--kanban-danger, #ef4444); }
.kanban-card-group-toggle { color: var(--kanban-accent, #3b82f6); }
.kanban-card-group-body { display: flex; flex-direction: column; margin-top: 6px; }
.kanban-card-group-row {
    display: flex; align-items: center; gap: 6px; padding: 3px 0; font-size: 0.82rem;
    border-bottom: 1px solid color-mix(in srgb, var(--kanban-card-border, #e2e8f0) 50%, transparent);
}
.kanban-card-group-row:last-child { border-bottom: none; }
.kanban-card-group-row-title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.kanban-card-group-row-title--expanded { text-decoration: underline; cursor: pointer; }
.kanban-card-group-row-toggle {
    flex-shrink: 0; background: none; border: none; cursor: pointer; padding: 0;
    display: inline-flex; align-items: center; width: 1em; height: 0.8em; color: var(--kanban-accent, #3b82f6);
}
.kanban-status-tag {
    flex-shrink: 0; border-radius: 10px; padding: 1px 8px; font-size: 0.7rem;
    background: var(--kanban-group-count-bg, #e2e8f0); color: var(--kanban-group-count-color, #475569); white-space: nowrap;
}
```

### 4. 既存実装の置換

- 現行 `KanbanCardGroup.svelte`（行レンダリング・青背景・×が上行）を本仕様で**全面置換**する。
- 現行 `KanbanCard.svelte` の `.kanban-card-expand`（絶対配置・▸/▾ テキスト）を本仕様のタイトル行内 SVG トグルに置換する。

---

## 完了条件 / 検証

- ON 時、サブカードを持つルートカードを展開すると、所属段＋タイトル＋サブカード一覧が出る（一覧が出ること＝従来の不足の修正）。
- サブカードのステータスが名前の左に出る。
- 展開/集約・×が SVG アイコンで、意味が分かる。×と集約トグルはタイトル行の右端。
- 子カードグループに親参照行が出て、押すと親へスクロールする。
- 展開中のカード名に下線が付き、押すと展開先へフォーカス（スクロール）する。
- `npm run build` 成功。E2E（0027）で操作検証。

---

## TODO

* [ ] project/issues/0024-...md 作成
* [ ] icons.ts — chevron-right / chevron-down / x の SVG
* [ ] KanbanCard.svelte — タイトル行内 SVG トグル・展開中下線・名前クリックでフォーカス
* [ ] KanbanCardGroup.svelte — 全面置換（所属段・親ナビ・タイトル行右端の集約/×・サブカード一覧・status 左）
* [ ] CardAffiliation 利用（0022）
* [ ] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。kaisou_my_idea.md（最上位/親ありの図・SVG・×位置）と kaisou_my_idea_4.md（ルートも一覧必須・×はタイトル行右端・SVG）を反映。配置/生成/再帰は 0025、枠線/フォーカスは 0026 に分離。
