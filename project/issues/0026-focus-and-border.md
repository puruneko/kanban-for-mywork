id: 0026
title: カードグループの枠線装飾とフォーカス挙動
status: closed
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
カードが多いと、展開で新しく生成されたカードグループがどこに出たか分からなくなる。生成されたものは見た目で区別でき（点線枠）、生成直後はフォーカスして（太い枠＋スクロール）位置が分かるようにしたい。フォーカスが外れたら元に戻す。

**何を実装するか**:
①ルートのカードグループは実線枠（点線にしない）。②展開で生成されたカードグループは「通常の2倍の太さ・間隔の広い点線」。③フォーカスされたカードグループは「通常の3倍の太さ」の枠にして、画面内へスクロール。④フォーカスが外れたら通常に戻す。⑤×（集約）を押したら親カードグループにもフォーカス。

**この Issue のゴール**:
枠線の区別とフォーカスの強調・スクロール・解除が仕様どおり動くこと。

**この Issue でやらないこと**:
カードグループの構造（0024）、生成・配置（0025）。本 Issue は枠線とフォーカスのみ。

---

## Status

closed

---

## Summary

ルートカードグループは実線、生成カードグループは2倍太・間隔広めの点線、フォーカス中は3倍太の枠にする。
展開・親移動・×集約時にフォーカスを設定し、スクロールし、外れたら解除する。
対応 spec: hierarchy-and-card-group.spec.md（BR-035〜BR-039・BR-032）。

---

## 依存関係

- 先行 Issue: 0023（focusedCardId・setFocusedCard・focusCardGroup）、0024（KanbanCardGroup）、0025（generated 生成）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. 枠線の区別（src/lib/components/KanbanCardGroup.svelte の CSS）

- 通常（ルート）枠線: `1px solid var(--kanban-card-border)`（0024 の既定）。**ルートは点線にしない（BR-035）**。
- 生成カードグループ（`generated=true`）: 通常の 2 倍太・間隔の広い点線（BR-036）。
  - `border-style: dashed` は dash 間隔を指定できないため、`border-image` で間隔の広い破線を描く。
  - 実装:
    ```css
    .kanban-card-group--generated {
        border: 2px dashed var(--kanban-card-border, #e2e8f0); /* フォールバック */
        /* 間隔の広い破線: 2px 太、dash 8px・gap 6px 相当 */
        border-image: repeating-linear-gradient(
            to right,
            var(--kanban-card-border, #e2e8f0) 0,
            var(--kanban-card-border, #e2e8f0) 8px,
            transparent 8px,
            transparent 14px
        ) 2;
    }
    ```
    注記: `border-image` は角の連続性が崩れる場合がある。崩れる場合は擬似要素 `::before`（`position:absolute; inset:0; border-radius 継承; background: repeating-linear-gradient(...)` をマスク利用）で枠を描く方式に切り替える。まず上記で実装し demo で確認する。

### 2. フォーカス枠（3倍太）

- `focusedCardId === card.id` のとき `.kanban-card-group--focused` を付け、枠線を通常の 3 倍（`3px`）にする（BR-037）。
- フォーカスが外れたら（`focusedCardId` が変わる/undefined）通常に戻す（BR-038）。class バインドで自動的に戻る。

```svelte
<div class="kanban-card-group"
     class:kanban-card-group--generated={generated}
     class:kanban-card-group--focused={boardCtx.focusedCardId === card.id}
     data-card-group-id={card.id}
     tabindex="-1"
     bind:this={rootEl}
     onblur={() => { if (boardCtx.focusedCardId === card.id) boardCtx.setFocusedCard(undefined); }}>
```

```css
.kanban-card-group--focused {
    border-width: 3px !important;       /* 通常 1px の 3 倍（BR-037） */
    border-style: solid;
    border-color: var(--kanban-accent, #3b82f6);
    border-image: none !important;       /* 生成点線より優先してフォーカス枠を見せる */
}
```

注記: 生成カードグループ（点線）がフォーカスされた場合もフォーカス枠（3px 実線）を優先する。フォーカスが外れたら点線（generated）に戻る。

### 3. フォーカス時のスクロール＋ネイティブ focus（src/lib/components/KanbanCardGroup.svelte）

`focusedCardId` が自分の id になったら、要素へスクロールし、ネイティブ focus を当てる（blur 検出のため）。

```typescript
let rootEl: HTMLElement | null = $state(null);
$effect(() => {
    if (boardCtx.focusedCardId === card.id && rootEl) {
        rootEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); // BR-039
        rootEl.focus({ preventScroll: true });
    }
});
```

注記（ベストプラクティス許容）: spec の目的は「生成位置が分かること」。ネイティブ focus + `onblur` 解除で目的を満たす。`onblur` 解除が誤作動する場合（パネル操作で即座に外れる等）は、`focusedCardId` を一定時間後に自動解除するタイマー方式に切り替えてよい。

### 4. フォーカスを設定するタイミング（KanbanBoard / KanbanCardGroup）

- **展開時**: `toggleExpand` で add したとき `focusedCardId = id`（0023 で実装済み）。これにより展開された（生成された）カードグループがフォーカスされる（BR-025 + フォーカス）。
- **親参照クリック時**: `focusCardGroup(parentId)` に加えて `setFocusedCard(parentId)` を呼ぶ。0024 の親参照ボタンを次に変更:
  ```typescript
  onclick={() => { boardCtx.setFocusedCard(pid); boardCtx.focusCardGroup(pid); }}
  ```
- **×（集約）時**: 0024 の `handleClose` を次に変更（BR-032）:
  ```typescript
  function handleClose() {
      const parentId = card.parentId;
      boardCtx.toggleExpand(card.id); // 集約（focusedCardId は toggleExpand の delete 側では変えない）
      if (parentId && boardCtx.getCard(parentId)) {
          boardCtx.setFocusedCard(parentId);
          boardCtx.focusCardGroup(parentId);
      } else {
          boardCtx.setFocusedCard(undefined);
      }
  }
  ```
- **展開中カード名クリック時**（0024）: `focusCardGroup(id)` に `setFocusedCard(id)` を併用してフォーカス枠も付ける。

### 5. toggleExpand の集約時にフォーカスを消さない調整（boardContext / KanbanBoard）

0023 の `toggleExpand` は add 時に `focusedCardId = id` を設定する。delete（集約）時は `focusedCardId` を変更しない（×ハンドラ側が親へ付け替えるため）。集約対象が現在のフォーカスだった場合のみ、ハンドラが親 or undefined に更新する。

---

## 完了条件 / 検証

- 生成カードグループが「間隔の広い 2 倍太の点線」で表示される。ルートは実線（点線でない）。
- サブカードを展開すると、生成カードグループが 3 倍太枠でフォーカスされ、画面内へスクロールする。
- 別の場所をクリック等でフォーカスが外れると枠が通常に戻る。
- 親参照クリックで親カードグループがフォーカス＋スクロールされる。
- ×（集約）で当グループが消え、親カードグループがフォーカスされる（親がいなければフォーカス解除）。
- `npm run build` 成功。E2E（0027）で検証。

---

## TODO

* [x] project/issues/0026-...md 作成
* [x] KanbanCardGroup.svelte — generated 点線（border-image）・focused 3倍枠・scrollIntoView＋focus・onblur 解除
* [x] KanbanCardGroup.svelte — 親参照/×/名前クリックで setFocusedCard 併用
* [x] boardContext/KanbanBoard — toggleExpand の集約時フォーカス据え置き調整（実装済みだったことを確認）
* [x] npm run build 成功確認
* [x] npm run test:e2e で検証（issue-0027 のE2E整備で確認済み）

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。kaisou_my_idea.md「生成枠線は通常より2倍太い間隔の広い点線／フォーカスは3倍太・外れると戻る」、kaisou_my_idea_3/4 のフォーカス・×で親フォーカスを反映。
* 2026-07-01 — 実装。`KanbanCardGroup.svelte` の `.kanban-card-group--generated` を border-image による間隔の広い点線に変更、`.kanban-card-group--focused` を border-width 3px の実線（border-image none で点線より優先）に変更。親参照ボタン・展開中カード名クリックに `setFocusedCard` を併用。toggleExpand の集約時フォーカス据え置き・×押下時の親フォーカス設定（`handleClose`）は既に実装済みだったことを確認（過去の 0018 系作業分）。`npm run build`・`npm run test:function`（134件）・`npm run test:e2e`（36件、issue-0027 で整備）を全通過。
