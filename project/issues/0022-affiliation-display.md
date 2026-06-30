id: 0022
title: カード上部の所属段（階層パス）表示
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
カードがどの見出し・どのまとまりに属するかを、カードの先頭に小さく参考表示したい。ただしグループのヘッダーで既に分かっている階層（グルーピングに使った段）は重複なので出さない。

**何を実装するか**:
カード先頭に「所属段」（階層パスのうちグルーピングで使っていない段）を、階層順に小さく薄く表示する。横幅に収まれば左揃え、溢れたら先頭に「…」を付けて右揃え（末尾＝最下層が見える）。所属段が無ければ行ごと出さない。

**この Issue のゴール**:
カード・カードグループの先頭に所属段が仕様どおり表示されること。

**この Issue でやらないこと**:
グルーピングのロジック自体（0020）、カードグループの構造（0024）。本 Issue は「所属段の算出と表示」のみ。

---

## Status

open

---

## Summary

カード先頭に所属段（階層パスのうち現在のグルーピングで未使用の段）を参照表示する。
収まれば左揃え、溢れたら先頭省略記号で右揃え。所属段が無ければ非表示。
対応 spec: hierarchy-and-card-group.spec.md（BR-015〜BR-018・EDGE「採用済み段は所属段として表示してはならない」）。

---

## 依存関係

- 先行 Issue: 0019（hierarchy）、0020（階層グルーピング状態）、0021（カード既定描画）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. 所属段の算出（src/lib/utils/cardTree.ts に追加）

グルーピングで採用済みの段を除いた所属段の name 配列を返す関数を追加する。

```typescript
import type { HierarchySegment } from '../models/card.js';

/**
 * 表示すべき所属段ラベルを返す。
 * - 階層グルーピングが無効（isHierarchyMode=false）のとき: 全段の name。
 * - 有効のとき: resolveHierarchyGroupId が採用する段（headingLevel までの heading と
 *   showUnits 時の直後 unit）を除いた残りの段の name。
 */
export function getDisplayedAffiliation(
    hierarchy: HierarchySegment[] | undefined,
    isHierarchyMode: boolean,
    headingLevel: number,
    showUnits: boolean
): string[] {
    if (!hierarchy || hierarchy.length === 0) return [];
    if (!isHierarchyMode) return hierarchy.map(s => s.name);

    // 採用済み段数を求める（resolveHierarchyGroupId と同じ走査）
    let consumed = 0;
    let headingCount = 0;
    let acceptingUnits = false;
    for (const seg of hierarchy) {
        if (seg.type === 'heading') {
            if (headingCount < headingLevel) { consumed++; headingCount++; acceptingUnits = true; }
            else break;
        } else {
            if (showUnits && acceptingUnits) consumed++;
            else if (!acceptingUnits) { /* heading 前の unit は採用されない */ }
        }
    }
    return hierarchy.slice(consumed).map(s => s.name);
}
```

注記: `resolveHierarchyGroupId`（0020）と採用ルールを完全に一致させること。両者がずれると所属段に採用済み段が混ざる。テストで突き合わせる。

### 2. context 供給（src/lib/context/boardContext.ts）

KanbanCard / KanbanCardGroup が現在のグルーピング状態を知る必要があるため、所属段を返すゲッターを足す。

```typescript
/** card の表示用所属段ラベル（現在のグルーピングを考慮）。 */
affiliationFor(card: CardData): string[];
```

KanbanBoard 実装:

```typescript
affiliationFor(card) {
    return getDisplayedAffiliation(card.hierarchy, isHierarchyMode, headingLevel, showUnits);
},
```

### 3. 所属段表示コンポーネント（共通化）

KanbanCard と KanbanCardGroup の両方で同じ表示をするため、所属段表示を小コンポーネント `CardAffiliation.svelte`（新規）に切り出す。

- props: `labels: string[]`。
- `labels.length === 0` のとき何も描画しない（行ごと非表示。BR-016）。
- 区切りは `›`（U+203A）。
- オーバーフロー検出: ルート要素を `bind:this`、`$effect` で `el.scrollWidth > el.clientWidth` を判定して `is-overflow` クラスをトグル。

```svelte
<script lang="ts">
    type Props = { labels: string[] };
    const { labels }: Props = $props();
    let el: HTMLDivElement | null = $state(null);
    let overflow = $state(false);
    $effect(() => {
        if (!el) return;
        overflow = el.scrollWidth > el.clientWidth;
    });
</script>

{#if labels.length > 0}
    <div class="kanban-card-affiliation" class:is-overflow={overflow} title={labels.join(' / ')} bind:this={el}>
        {labels.join(' › ')}
    </div>
{/if}

<style>
    .kanban-card-affiliation {
        font-size: 0.66rem; /* 本文の約半分（BR: 半分くらいの大きさ） */
        color: var(--kanban-text-muted, #94a3b8);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        direction: ltr;
        text-align: left; /* 収まる場合は左揃え（BR-017） */
        margin-bottom: 2px;
    }
    /* 溢れる場合は先頭を「…」にして右揃え（BR-018） */
    .kanban-card-affiliation.is-overflow {
        direction: rtl;
        text-align: right;
    }
</style>
```

注記（オーバーフロー時の文字順）: `direction: rtl` は省略記号を先頭側に出すが、`›` 区切りの順序が視覚的に乱れる場合がある。乱れる場合は内側に `<bdi dir="ltr">` でラップして文字順を保つ。まず上記で実装し、demo で確認して必要なら `bdi` を足す。

### 4. KanbanCard.svelte / KanbanCardGroup.svelte で使用

各カード／カードグループの先頭で `<CardAffiliation labels={boardCtx?.affiliationFor(card) ?? []} />` を描画する（0021 で入れた所属プレースを置き換える）。KanbanCardGroup では `affiliationFor(parentCard)`。

### 5. エクスポート

`CardAffiliation` は内部コンポーネントのため `src/index.ts` への公開は不要（必要なら追加可）。

---

## 完了条件 / 検証

- 階層グルーピング無効時: カードに全階層の所属段が出る。
- 階層グルーピング有効時: グループヘッダーに出ている段は所属段に出ず、残りの段のみ出る（heading レベル 1 なら H2 以降）。
- 所属段が長い場合、先頭「…」付き右揃えになる。収まる場合は左揃え。
- 所属段が無いカードは所属行が出ない。
- `getDisplayedAffiliation` と `resolveHierarchyGroupId` の採用段数が一致することを単体テストで確認。
- `npm run test:function` 通過、`npm run build` 成功。

---

## TODO

* [x] project/issues/0022-...md 作成
* [x] cardTree.ts — getDisplayedAffiliation 追加
* [x] boardContext.ts — affiliationFor 追加
* [x] CardAffiliation.svelte — 新規（左/右揃え切替・先頭省略）
* [x] KanbanCard.svelte / KanbanCardGroup.svelte — CardAffiliation 使用
* [x] tests/unit/cardTree.test.ts — getDisplayedAffiliation と resolveHierarchyGroupId の整合テスト
* [x] npm run test:function 通過確認
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。kaisou_my_idea.md「グルーピングされていない階層を表示／収まれば左・溢れたら先頭…で右」、kaisou_my_idea_4.md の左右揃え指示を反映。
* 2026-06-30 — 実装完了。`getDisplayedAffiliation` は issue 仕様の `slice(consumed)` アプローチが `showUnits=false` 時に heading 間の unit を誤って隠すバグを含んでいたため、インデックスセット方式に修正して `resolveHierarchyGroupId` との整合性を確認。全テスト (134) 通過・ビルド成功。

## History

### 2026-06-30

- User Instruction:
  - issue-0022 を実装する。

- Change:
  - `cardTree.ts` — `getDisplayedAffiliation` を追加（インデックスセット方式で採用済み段を除外）。
  - `boardContext.ts` — `affiliationFor(card: CardData): string[]` を BoardContext 型に追加。
  - `KanbanBoard.svelte` — `affiliationFor` 実装を boardCtx に追加。
  - `CardAffiliation.svelte` — 新規作成（overflow 検出・左/右揃え切替・先頭省略）。
  - `KanbanCard.svelte` / `KanbanCardGroup.svelte` — インライン所属段表示を `<CardAffiliation>` に置き換え、`boardCtx.affiliationFor` を使用。
  - `cardTree.test.ts` — `getDisplayedAffiliation` の単体テストと `resolveHierarchyGroupId` との整合テストを追加（134 テスト全通過）。

- Rationale:
  - `slice(consumed)` 方式は heading 間の unit（showUnits=false 時）が採用数にカウントされず誤ってスライスされるため、インデックスセット方式に変更した。
