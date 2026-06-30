id: 0025
title: サブカード展開による新規カードグループ生成（フラット配置・再帰）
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
カードグループのサブカード一覧で、子を持つサブカードの展開ボタンを押したら、その子カードたちが**新しいカードとして生成されて表示**されてほしい。今の実装では押しても何も生成されない。

**何を実装するか**:
サブカードを展開したら、そのサブカードを親とする新しいカードグループを、同じレーン内にフラット（ネストで深く字下げしない）に生成・表示する。さらにその中の子も同様に展開でき、再帰的に新しいカードグループが生成される。各カードグループは「親カードグループへ移動」で行き来できる。

**この Issue のゴール**:
ルートカードの展開も、サブカードの展開も、すべて「新しいカードグループが生成されてレーンに並ぶ」挙動になること。

**この Issue でやらないこと**:
カードグループ 1 個の見た目（0024）、フォーカス枠・点線枠（0026）。本 Issue は「どこに・いくつ生成して並べるか」。

---

## Status

open

---

## Summary

展開されたカード（ルート・サブカードを問わず、子を持つもの）ごとにカードグループを生成し、対象レーン内にフラットに並べる。
ネストせず、親子間はカードグループの親参照で移動する。
対応 spec: hierarchy-and-card-group.spec.md（BR-025・BR-020〜BR-021）。

---

## 依存関係

- 先行 Issue: 0023（context・展開状態・laneCards）、0024（KanbanCard 集約状態／KanbanCardGroup 本体）。
- 後続 Issue: 0026（生成カードグループの枠線・フォーカス）。

---

## 表示モデル（フラット生成）

- レーンには**ルートカード**のみが配置される（0023）。
- ルートカードが展開されたら、そのカードは KanbanCardGroup（`generated=false`）として描画される。
- そのルートの子孫のうち**展開されていて子を持つカード**は、それぞれ KanbanCardGroup（`generated=true`）として、同じレーンに**フラットに追加**される（ネストして深く字下げしない）。
- 生成されたカードグループの中の子カードも、子を持てば展開トグルを持ち、押すとさらに別の生成カードグループが同じレーンに追加される（再帰だが配置はフラット）。
- 並び順: ルートのカードグループ → そのルート配下で展開された子孫のカードグループ（展開順／DFS 順のいずれか。実装は DFS 安定順）。

例（タスクA がルート、サブb が展開済み・サブb は子サブサブw/x を持つ）:
- レーンに「タスクA のカードグループ（サブa, サブb を一覧表示、サブb に展開アイコン）」
- その下に「サブb のカードグループ（親参照=タスクA、サブサブw, サブサブx を一覧表示）」

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/utils/cardTree.ts に追加

```typescript
/**
 * card の最上位（ルート）の id を返す。parentId を辿り、存在しなくなった時点の id。
 * 循環参照は辿り上限（cards 数）で打ち切る。
 */
export function getRootId(
    card: CardData,
    cardById: Map<string, CardData>
): string {
    let cur = card;
    const seen = new Set<string>();
    while (cur.parentId && cardById.has(cur.parentId) && !seen.has(cur.id)) {
        seen.add(cur.id);
        cur = cardById.get(cur.parentId)!;
    }
    return cur.id;
}
```

### 2. context に生成対象の解決を追加（src/lib/context/boardContext.ts）

```typescript
/**
 * rootId をルートとする子孫のうち、展開されていて子を持つカードを DFS 順で返す。
 * これらが generated=true のカードグループとして生成される。
 */
getGeneratedGroups(rootId: string): CardData[];
```

KanbanBoard 実装:

```typescript
getGeneratedGroups(rootId) {
    const result: CardData[] = [];
    const walk = (id: string) => {
        for (const child of (childrenMap.get(id) ?? [])) {
            const childHasKids = (childrenMap.get(child.id) ?? []).length > 0;
            if (expandedIds.has(child.id) && childHasKids) {
                result.push(child);
            }
            walk(child.id); // 孫以降も探索（展開されていれば追加）
        }
    };
    walk(rootId);
    return result;
},
```

注記: ルート自身が展開でも、ルートは KanbanLane が直接 KanbanCardGroup として描く（getGeneratedGroups には含めない）。生成リストは「ルート配下で展開された子孫」のみ。

### 3. src/lib/components/KanbanLane.svelte

レーン本体のカード描画を次のロジックに置き換える。`stableCards` はこのレーンのルートカード（0023 で laneCards に絞り済み）。

```svelte
<div class="kanban-lane-body" bind:this={laneBodyEl}>
    {#each stableCards as card (card.id)}
        {@const cg = boardCtx?.cardGroupDisplay ?? false}
        {@const hasKids = (boardCtx?.getChildCards(card.id) ?? []).length > 0}
        {@const expanded = boardCtx?.expandedIds.has(card.id) ?? false}

        <div animate:flip={{ duration: 150 }}>
            {#if card.id === dnd.draggedCardId && isSourceDuringDrag}
                <div class="kanban-card-source-ghost">
                    <KanbanCard {card} {cardSnippet} sourceLaneId={lane.id} {groupId} />
                </div>
            {:else if cg && hasKids && expanded}
                <!-- ルートカードグループ（generated=false。0024） -->
                <KanbanCardGroup {card} {cardSnippet} generated={false} />
            {:else}
                <KanbanCard {card} {cardSnippet} sourceLaneId={lane.id} {groupId} />
            {/if}
        </div>

        <!-- このルート配下で展開された子孫のカードグループをフラットに生成（0025） -->
        {#if cg}
            {#each boardCtx?.getGeneratedGroups(card.id) ?? [] as g (g.id)}
                <div animate:flip={{ duration: 150 }}>
                    <KanbanCardGroup card={g} {cardSnippet} generated={true} />
                </div>
            {/each}
        {/if}
    {/each}

    {#if insertIndicatorY !== null}
        <div class="kanban-insertion-indicator" style="top: {insertIndicatorY}px" aria-hidden="true"></div>
    {/if}
</div>
```

注意:
- 既存の「2 つ目の `{#each stableCards}` で KanbanCardGroup を出すブロック」は削除し、上記に一本化する。
- `KanbanCardGroup` の props は 0024 で `card`（親カード）・`generated` に統一済み。`parentCard`/`cards`/`sourceLaneId` の旧 props は使わない。
- DnD・順序保持（`stableCards`）はルートカードのみが対象なので従来ロジックのままで問題ない（子カードはレーンに無い）。

### 4. 集約時の整合

- カードを集約（toggleExpand で削除）すると、`getGeneratedGroups` の結果から外れて生成カードグループが消える。
- ある親を集約したとき、その子孫の展開状態を残すか畳むかは **残す**（再展開時に元の展開状態が復元される）。ただし親が集約されると getGeneratedGroups は親をたどらないため子孫グループも非表示になる（親が再展開されると再表示）。これは想定挙動。

---

## 完了条件 / 検証

- カードグループ内のサブカード（子持ち）の展開アイコンを押すと、同じレーンに新しいカードグループが生成・表示される。
- 生成されたカードグループはネストせずフラットに並ぶ。
- 生成カードグループ内の子も展開でき、さらに別のカードグループが生成される（再帰）。
- 集約すると生成カードグループが消える。
- `npm run build` 成功。E2E（0027）で展開→生成を検証。

---

## TODO

* [x] project/issues/0025-...md 作成
* [x] cardTree.ts — getRootId 追加
* [x] boardContext.ts — getGeneratedGroups 追加
* [x] KanbanBoard.svelte — getGeneratedGroups 実装（DFS 走査）
* [x] KanbanLane.svelte — RenderItem フラットリストで root + generated を単一 each に一本化。KanbanCardGroup 内のネスト描画を削除。
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。kaisou_my_idea_4.md「サブカードが展開されたら新しいカードとして新規生成される（今はされない）」、kaisou_my_idea.md「タスクA を押すとサブa/サブb が新たなカードグループとして表示」を反映。配置はフラット（DFS 順）。
* 2026-06-30 — 実装完了。animate:flip の制約（keyed each の唯一の子でなければならない）のため、inner each 内に生成グループを並べる方式が使えず、script で RenderItem フラットリストを計算して単一の each で描画する方式を採用。KanbanCardGroup 内のネスト KanbanCardGroup 描画を削除し、レーンが一元管理する構造に変更。全テスト (134) 通過・ビルド成功。

## History

### 2026-06-30

- User Instruction:
  - サブカードの展開ボタンを押してもサブサブカードが生成されない問題を修正する。

- Change:
  - `cardTree.ts` — `getRootId` 追加。
  - `boardContext.ts` — `getGeneratedGroups(rootId)` を型定義に追加。
  - `KanbanBoard.svelte` — `getGeneratedGroups` 実装（DFS で展開済み・子持ちの子孫を収集）。
  - `KanbanLane.svelte` — `RenderItem` 型と `renderItems()` derived を追加し、root + generated をフラットリストで単一 each 描画に変更。
  - `KanbanCardGroup.svelte` — body 内のネスト `KanbanCardGroup` 描画を削除。

- Rationale:
  - 旧実装は KanbanCardGroup 内に KanbanCardGroup をネストしていたが、issue 0025 仕様「フラット生成」に反する。レーンが `getGeneratedGroups` で DFS 収集したグループをフラット配置することで仕様に合致させた。`animate:flip` の制約により inner each 方式が使えないため script で事前にフラットリストを計算する方式を採用。
