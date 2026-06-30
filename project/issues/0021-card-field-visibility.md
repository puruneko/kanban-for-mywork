id: 0021
title: カード表示フィールドの表示ON/OFF設定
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
現在カードは、文字列フィールドを無条件に全部並べて表示している。利用者は「カードに何を表示するか」を自分で選びたい。階層パス（所属）とタイトルは必ず要るが、それ以外（ステータス・優先度・担当など）は出したり隠したりしたい。

**何を実装するか**:
カードの表示項目を「階層パス＋タイトルは必須」「それ以外は設定で ON/OFF（既定は全部 OFF）」にする。設定 UI はレーン設定（`LaneSettingsPanel`）と同じ方式のパネルで、各フィールドの表示トグルと並び替えを提供する。

**この Issue のゴール**:
既定でカードが「所属＋タイトルのみ」になり、設定パネルで任意フィールドを表示・並び替えできること。

**この Issue でやらないこと**:
所属段（階層パス）の表示詳細は 0022。カードグループ表示は 0023〜。`cardSnippet`（利用側カスタム描画）が渡された場合は本設定の対象外（従来どおり利用側に委ねる）。

---

## Status

open

---

## Summary

カードの既定表示を「階層パス（所属）＋タイトル」のみとし、その他フィールドの表示有無・順序を設定で制御する。
設定 UI は `LaneSettingsPanel` と同様のオーバーレイパネルで提供する。
対応 spec: hierarchy-and-card-group.spec.md（BR-012〜BR-014）。

---

## 依存関係

- 先行 Issue: 0019（`visibleCardFields` config フィールド）。
- 関連: 0022（所属段表示）。本 Issue ではタイトル表示まで、所属段の細部は 0022。

---

## 実装仕様（詳細・この通りに実装する）

### 1. 表示モデル

- **必須表示**: 階層パス（所属段。0022 で詳細化）とタイトル（`card.title`）。常に表示する。
- **任意表示**: `config.visibleCardFields: string[]` に含まれるキーのフィールドのみ、配列の順序で表示する。
- 既定 `visibleCardFields = []` のとき、任意フィールドは表示されない（所属＋タイトルのみ）。

### 2. src/lib/context/boardContext.ts

`BoardContext` に追加する（読み取り専用ゲッター）。

```typescript
/** カードで表示する任意フィールドのキー一覧（順序付き）。 */
readonly visibleCardFields: string[];
```

### 3. src/lib/components/KanbanBoard.svelte

3-1. ローカルステートを追加する。

```typescript
let visibleCardFields = $state<string[]>(config.visibleCardFields ?? []);
```

3-2. `boardCtx` にゲッターを追加する。

```typescript
get visibleCardFields() { return visibleCardFields; },
```

3-3. `currentConfig` に `visibleCardFields` を含める。

3-4. カード表示項目設定を開くボタンと状態を追加する（レーン設定と同様）。`BoardSettingsPanel` に `onOpenCardFieldSettings` prop を渡し、`showCardFieldSettings` 状態でパネルを開閉する。

```typescript
let showCardFieldSettings = $state(false);
```

```svelte
{#if showCardFieldSettings}
    <CardFieldSettingsPanel
        {fieldDefinitions}
        {visibleCardFields}
        onChange={handleVisibleCardFieldsChange}
        onClose={() => (showCardFieldSettings = false)}
    />
{/if}
```

```typescript
function handleVisibleCardFieldsChange(keys: string[]) {
    visibleCardFields = keys;
    onConfigChange?.({ config: { ...currentConfig, visibleCardFields: keys } });
}
```

### 4. src/lib/components/BoardSettingsPanel.svelte

「レーン設定」ボタンの下に「カード表示項目」ボタンを追加する。

```svelte
<div class="settings-row">
    <span class="settings-label">カード表示項目</span>
    <button class="lane-settings-btn" onclick={() => { open = false; onOpenCardFieldSettings?.(); }}>設定…</button>
</div>
```

props に `onOpenCardFieldSettings?: () => void;` を追加する。

### 5. src/lib/components/CardFieldSettingsPanel.svelte（新規）

`LaneSettingsPanel.svelte` をひな型にしたオーバーレイパネル。各フィールドの表示トグルと並び替えを提供する。

- props:
  ```typescript
  type Props = {
      fieldDefinitions: FieldDefinition[];
      visibleCardFields: string[];
      onChange?: (keys: string[]) => void;
      onClose?: () => void;
  };
  ```
- 対象フィールド: `fieldDefinitions` のうち `key !== 'title'`（タイトルは必須のため除外）。`section` は 0020 で fieldDefinitions から除去済み。
- 表示順リスト:
  - まず `visibleCardFields` の順（ON の項目）。
  - 続いて未選択（OFF）の項目を `fieldDefinitions` 順で並べる。
- 各行: フィールドラベル＋表示トグル（ON/OFF）。ON の行はドラッグハンドルで並び替え可能（`LaneSettingsPanel` のポインタ並べ替えを流用）。
- トグル変更時・並び替え時に、ON の項目だけを順序付きで集めて `onChange(keys)` を即時に呼ぶ（保存ボタンなし）。
- CSS・オーバーレイ構造・ポインタ並べ替えロジックは `LaneSettingsPanel.svelte` を流用する。

### 6. src/lib/components/KanbanCard.svelte

デフォルト描画（`cardSnippet` が無いとき）を、必須＋任意フィールドのみ表示するよう変更する。

```svelte
{#if cardSnippet}
    {@render cardSnippet(card)}
{:else}
    <div class="kanban-card-default">
        <!-- 所属段（階層パス）は 0022 で詳細化。タイトルは必須表示。 -->
        {#if typeof card.title === 'string'}
            <div class="kanban-card-title-row">
                <span class="kanban-card-title">{card.title}</span>
                <!-- 展開/集約ボタンは 0024 で追加 -->
            </div>
        {/if}
        <!-- 任意フィールド: visibleCardFields の順で表示 -->
        {#each boardCtx?.visibleCardFields ?? [] as key}
            {#if key !== 'title' && card[key] !== undefined && card[key] !== null}
                <div class="kanban-card-field">
                    <span class="kanban-card-key">{fieldLabel(key)}:</span>
                    <span class="kanban-card-value">{formatFieldValue(card[key])}</span>
                </div>
            {/if}
        {/each}
    </div>
{/if}
```

- `fieldLabel(key)`: `fieldDefinitions` から label を引く。`fieldDefinitions` は context 経由で渡すか、KanbanCard に prop で渡す。**実装方針**: `boardContext` に `readonly fieldLabels: Map<string, string>` を追加し、KanbanBoard で `fieldDefinitions` から構築して供給する。
- `formatFieldValue(v)`: 文字列はそのまま、配列は `', '` 連結、数値・真偽は `String(v)`。
- 旧来の「`Object.entries(card)` を全部出す」ロジックは削除する。
- `id` の表示は任意フィールド扱いにはしない（必要なら別途トグルだが本 Issue では非表示既定でよい。現状の `.kanban-card-id` 表示は削除または `visibleCardFields` に 'id' を入れたときのみ表示）。**判断**: `id` はデバッグ用のため既定非表示とし、表示しない。

### 7. context: fieldLabels 供給

`boardContext.ts` に追加し、KanbanBoard で構築する。

```typescript
readonly fieldLabels: Map<string, string>;
```

```typescript
// KanbanBoard
const fieldLabels = $derived(new Map(fieldDefinitions.map(fd => [fd.key, fd.label])));
// boardCtx:
get fieldLabels() { return fieldLabels; },
```

### 8. エクスポート

`src/lib/components/index.ts` と `src/index.ts` に `CardFieldSettingsPanel` を追加する。

---

## 完了条件 / 検証

- 既定（`visibleCardFields` 未設定）でカードがタイトルのみ（所属段は 0022）になる。
- 「カード表示項目」設定で任意フィールドを ON にすると表示され、並び替えると順序が変わる。
- `cardSnippet` を渡したデモは従来どおり利用側描画になる。
- `npm run test:function` 通過、`npm run build` 成功。
- E2E（任意）: フィールドトグルで表示が変わることを検証。

---

## TODO

* [x] project/issues/0021-...md 作成
* [x] boardContext.ts — visibleCardFields / fieldLabels 追加
* [x] KanbanBoard.svelte — visibleCardFields 状態・fieldLabels・設定パネル開閉・currentConfig 更新
* [x] BoardSettingsPanel.svelte — 「カード表示項目」ボタン・onOpenCardFieldSettings prop
* [x] CardFieldSettingsPanel.svelte — 新規（LaneSettingsPanel ベース。表示トグル＋並べ替え）
* [x] KanbanCard.svelte — 既定描画を visibleCardFields ベース（タイトル必須＋任意フィールド）に変更。formatFieldValue ヘルパ追加
* [x] components/index.ts / src/index.ts — CardFieldSettingsPanel エクスポート
* [x] npm run test:function 通過確認（124 passed）
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。kaisou_my_idea_4.md「階層パスとタイトルは必須、それ以外は設定で ON/OFF、デフォルト全部 OFF」を反映。設定 UI はレーン設定方式（LaneSettingsPanel 流用）。
