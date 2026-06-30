id: 0017
title: 階層データモデルと階層グルーピング設定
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
このライブラリは現在、カードを「ただのフラットなリスト」として扱っており、グループ分けは「カードの section フィールド（文字列の配列）の値が一致するもの同士」でまとめるだけだった。
一方で、利用者は別プロジェクトの markdown タスク管理ツール（見出し H1/H2/H3 の下に箇条書きとチェックボックスでタスクを書く形式）と、このカンバンを連携させたい。markdown の見出し構造をカンバンの階層としてそのまま表現できると、タスクの所属が一目でわかる。

**何を実装するか**:
カードに「階層パス」という新しい標準フィールドを持たせる。階層パスは見出し（セクション）とまとまり（ユニット）を出現順に並べた配列で、markdown の構造をそのまま写し取れる。
そのうえで、グループ選択に「階層」という選択肢を追加し、「どの見出しレベルまででグループ化するか（headingレベル）」と「ユニットでも区切るか（ユニット表示）」を設定できるようにする。

**この Issue のゴール**:
階層パスのデータ型を定義し、それを使ったグループ分け（グループ ID 生成）とその設定 UI までを完成させる。サブカードの展開表示（カードグループ表示）は次の Issue 0018 で扱う。

**この Issue でやらないこと**:
markdown の解析（ホスト側の責務）、カード親子関係を使った展開表示、データの保存。

---

## Status

cancelled（中止）

本 Issue は Issue 0019〜0027 に再構成された。実装方針が要求と乖離したため中止する。
本 Issue のデータモデル・階層グルーピングの範囲は Issue 0019・0020 に引き継がれる。

---

## Summary

カードに階層構造（セクション・ユニット）とカード親子関係を表す型を標準装備する。
階層を用いたグルーピングを導入し、heading レベル指定とユニット表示を設定できるようにする。
本 Issue はデータモデルと階層グルーピングの表示までを範囲とし、カードグループ表示機能は Issue 0018 で扱う。

---

## Current Direction

- データモデルは「型付き階層パス + parentId」を採用する（後方互換のため任意フィールド）。
- 既存 `section: string[]` / `sectionDepth` は廃止せず残すが、新規 UI は階層パスベースに統一する。
- グループ選択コンボに値 `__hierarchy__` の「階層」選択肢を追加する。
- 階層グルーピング時は heading レベル（既定 2）までのセクション段でグループ ID を生成し、ユニット表示が ON のときのみ直下にユニット段を加える。
- 対応 spec: hierarchy-and-card-group.spec.md（BR-001〜BR-009）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/models/card.ts

`HierarchySegment` 型を追加し、`CardData` に `hierarchy` と `parentId` を追加する。

```typescript
/** 階層パスの 1 段。heading（セクション）または unit（ユニット）。 */
export type HierarchySegment =
    | { type: 'heading'; level: number; name: string }
    | { type: 'unit'; name: string };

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

`KanbanBoardConfig` に 2 フィールドを追加する（既存フィールドは変更しない）。

```typescript
/** 階層グルーピング時、グループ化に使う heading の最大レベル。最小 1、既定 2。 */
headingLevel?: number;
/** 階層グルーピング時、heading 直下でユニット段でも区切るか。既定 false。 */
showUnits?: boolean;
```

予約値の扱い: `groupBy === '__hierarchy__'` のとき「階層グルーピングモード」とする。定数は cardDistribution.ts に置く（下記）。

### 3. src/lib/utils/cardDistribution.ts

3-1. 定数を追加する。

```typescript
export const HIERARCHY_GROUP_BY = '__hierarchy__';
```

3-2. 階層パスからグループ ID を解決する関数を追加する。

```typescript
/**
 * カードの階層パスからグループ ID を生成する。
 * - heading 段を先頭から headingLevel 個まで採用する。
 * - showUnits=true のとき、採用した最後の heading 以降に連続する unit 段を続けて採用する。
 * - 採用した段の name を ' / ' で連結したものをグループ ID とする。
 * - 採用できる段が無い場合は UNGROUPED_ID を返す。
 */
export function resolveHierarchyGroupId(
    hierarchy: HierarchySegment[] | undefined,
    headingLevel: number,
    showUnits: boolean
): string {
    if (!hierarchy || hierarchy.length === 0) return UNGROUPED_ID;
    const parts: string[] = [];
    let headingCount = 0;
    let lastWasAcceptedHeading = false;
    for (const seg of hierarchy) {
        if (seg.type === 'heading') {
            if (headingCount < headingLevel) {
                parts.push(seg.name);
                headingCount++;
                lastWasAcceptedHeading = true;
            } else {
                break; // headingLevel を超えた heading 以降は無視
            }
        } else { // unit
            if (showUnits && lastWasAcceptedHeading) {
                parts.push(seg.name);
            } else if (!showUnits) {
                // ユニット表示 OFF のときは unit を採用しない（heading の連続性は保つ）
            }
        }
    }
    return parts.length > 0 ? parts.join(' / ') : UNGROUPED_ID;
}
```

注意（spec BR-007/008・EDGE）: ユニット段は「採用した heading の直下に来るもの」のみ採用する。heading レベルを超えた後の unit 段は採用しない。

3-3. `distributeCardsByGroup` に階層モードを通すための新関数を追加する（既存関数は変更せず温存）。

```typescript
/**
 * 階層パスベースでカードをグループ→レーンに配分する。
 * distributeCardsByGroup と同じ構造の戻り値（Map<groupId, Map<laneId, CardData[]>>）。
 */
export function distributeCardsByHierarchy(
    cards: CardData[],
    lanes: LaneDefinition[],
    headingLevel: number,
    showUnits: boolean,
    groups?: GroupDefinition[],
    globalFilter?: FilterGroup
): Map<string, Map<string, CardData[]>> {
    // 実装は distributeCardsByGroup を踏襲し、
    // resolveGroupId(card[groupByField], depth) の代わりに
    // resolveHierarchyGroupId(card.hierarchy, headingLevel, showUnits) を使う。
}
```

3-4. ツリー描画でユニット段を小さく表示するため、`GroupTreeNode` に種別メタを追加する。

```typescript
export type GroupTreeNode = {
    readonly id: string;
    readonly hasCards: boolean;
    /** 'unit' のとき KanbanGroupTree が小さいラベルで描画する。既定 'heading'。 */
    readonly segmentKind?: 'heading' | 'unit';
    readonly children: GroupTreeNode[];
};
```

`buildGroupTree` のシグネチャを拡張し、各グループ ID の最終段が unit か heading かを渡せるようにする。
階層モードでは「グループ ID → その最終段の type」のマップを `distributeCardsByHierarchy` 内で作って `buildGroupTree` に渡す。フィールドモード（既存）では全ノード `segmentKind: 'heading'` 相当とする（小ラベルにしない）。

```typescript
export function buildGroupTree(
    groupCardMap: Map<string, unknown>,
    groups?: GroupDefinition[],
    segmentKindById?: Map<string, 'heading' | 'unit'>
): GroupTreeNode[]
```

`_buildTreeLevel` でノード生成時に `segmentKind: segmentKindById?.get(childId) ?? 'heading'` を設定する。

### 4. src/lib/components/KanbanBoard.svelte

4-1. ローカルステートを追加する（67〜74 行の既存ステート群の隣）。

```typescript
let headingLevel = $state<number>(config.headingLevel ?? 2);
let showUnits = $state<boolean>(config.showUnits ?? false);
```

4-2. 階層モード判定と groupCardMap の分岐を追加する（79〜91 行付近）。

```typescript
const isHierarchyMode = $derived(groupBy === HIERARCHY_GROUP_BY);
const isGroupMode = $derived(!!groupBy);

const groupCardMap = $derived(
    isHierarchyMode
        ? distributeCardsByHierarchy(cards, lanes, headingLevel, showUnits, config.groups, globalFilter)
        : isGroupMode
            ? distributeCardsByGroup(cards, lanes, groupBy!, config.groups, globalFilter, sectionDepth)
            : new Map()
);
```

4-3. グループ選択コンボ（192〜205 行）に「階層」選択肢を追加し、右側に headingレベルとユニット表示のコントロールを並置する。

```svelte
<select ... onchange={handleGroupByChange}>
    <option value="">なし</option>
    <option value={HIERARCHY_GROUP_BY}>階層</option>
    {#each fieldDefinitions as fd}
        <option value={fd.key}>{fd.label}</option>
    {/each}
</select>

{#if isHierarchyMode}
    <div class="kanban-hierarchy-controls">
        <span class="kanban-groupby-label">heading</span>
        <button class="depth-btn" onclick={() => handleHeadingLevel(-1)} disabled={headingLevel <= 1}>−</button>
        <span>{headingLevel}</span>
        <button class="depth-btn" onclick={() => handleHeadingLevel(1)}>＋</button>
        <label class="kanban-groupby-label">
            <input type="checkbox" checked={showUnits} onchange={handleShowUnits} />
            ユニット表示
        </label>
    </div>
{/if}
```

4-4. ハンドラを追加する。`handleGroupByChange` は既存のまま（value をそのまま groupBy に入れる）で `__hierarchy__` を受け付ける。

```typescript
function handleHeadingLevel(delta: number) {
    headingLevel = Math.max(1, headingLevel + delta);
    onConfigChange?.({ config: { ...currentConfig, headingLevel } });
}
function handleShowUnits(e: Event) {
    showUnits = (e.target as HTMLInputElement).checked;
    onConfigChange?.({ config: { ...currentConfig, showUnits } });
}
```

4-5. `currentConfig`（155〜167 行）に `headingLevel`・`showUnits` を加える。

### 5. src/lib/components/KanbanGroupTree.svelte

`node.segmentKind === 'unit'` のとき、仮想親ヘッダーの `.kanban-section-name` を小さいクラス（例 `.kanban-section-name--unit { font-size: 0.78rem; font-weight: 600; opacity: 0.85; }`）にする。`getGroupLabel` はそのまま使う。

### 6. src/lib/components/BoardSettingsPanel.svelte

「セクション表示階層」コントロール（126〜133 行）は section フィールドモード専用として残す。階層モードの headingレベルはツールバー側（4-3）で操作するため、本パネルには重複追加しない。

### 7. エクスポート

- `src/lib/models/index.ts` に `HierarchySegment` を追加。
- `src/index.ts` の Models 節に `HierarchySegment`、Utils 節に `resolveHierarchyGroupId`・`distributeCardsByHierarchy`・`HIERARCHY_GROUP_BY` を追加。

### 8. demo/sampleData.ts

既存カードの一部（最低 1 セクション分、例: 株主総会の agm-001〜agm-007）に `hierarchy` を追加する。形式例:

```typescript
hierarchy: [
    { type: 'heading', level: 1, name: 'イベント・渉外' },
    { type: 'heading', level: 2, name: '株主総会' },
    { type: 'unit', name: '会場準備' },
],
```

`section` フィールドは残してよい（後方互換確認のため）。

### 9. テスト tests/unit/cardDistribution.test.ts

以下を追加する。

- `resolveHierarchyGroupId`:
  - heading のみ・headingLevel=2 → `'A / B'`。
  - headingLevel=1 → `'A'`。
  - showUnits=true・unit が heading 直下 → `'A / B / U'`。
  - showUnits=false → unit は無視され `'A / B'`。
  - hierarchy 未設定 → `UNGROUPED_ID`。
  - headingLevel が heading 段数を超える → 存在分のみ（EDGE）。
- `distributeCardsByHierarchy`: 2 カードが別グループに分かれることを検証。

---

## 修正仕様（実装確認後に追加・2026-06-30）

実装を確認した結果、`kaisou_my_idea.md` とのズレが見つかった。以下を追加で修正する。

### 修正 0017-1: グルーピングから「セクション関連」を削除し「階層」に一本化する

**根拠**: `kaisou_my_idea.md`「グループで『階層』を追加（セクション関連は削除）」。

**現状**: グループ選択コンボに `section` を含む全 `fieldDefinitions` が選択肢として残り、`BoardSettingsPanel.svelte` に「セクション表示階層」（`sectionDepth`）コントロールも残っている。

**修正内容**:
- `BoardSettingsPanel.svelte` の「セクション表示階層」コントロール（`sectionDepth` 用の行・`isSectionGroupMode` 関連）を削除する。
- `KanbanBoard.svelte` の `sectionDepth` ローカルステート・`currentConfig` の `sectionDepth` を削除する。
- グループ選択コンボの `fieldDefinitions` 由来の選択肢のうち、`section` フィールドは選択肢から除外する（他フィールドのフィールドグルーピングは残してよい）。
- `distributeCardsByGroup` / `resolveGroupId` / `sectionDepth` 自体（cardDistribution.ts）は他フィールドのグルーピングで使うため削除しない。
- `demo/sampleData.ts` の `sampleFieldDefinitions` から `section` 行を削除し、`sampleGroups`（section 系グループ定義）を階層パスベースの確認に置き換える。

**注意（要確認）**: これは「section グルーピング」という既存挙動の削除であり後方互換に影響する。`CardData.section` フィールド自体（データ）は残してよいが、グルーピング UI 上の「セクション」選択肢を消す。意図が「section データも完全廃止」であれば追加指示すること。

### 修正 0017-2: 階層モード時のサンプルデータ整備

**現状**: `hierarchy` を付けたサンプルが一部のみで、ユニット表示 ON/OFF の差や heading レベル変更の効果を確認しづらい。

**修正内容**: `demo/sampleData.ts` で、最低 2 セクション・各セクション内に複数ユニットを持つ `hierarchy` を付与し、heading レベル 1/2 とユニット表示 ON/OFF の表示差をデモで確認できるようにする。

---

## TODO

* [x] project/issues/0017-...md 作成
* [x] project/specs/hierarchy-and-card-group.spec.md 作成
* [x] src/lib/models/card.ts — HierarchySegment / hierarchy / parentId 追加
* [x] src/lib/models/board.ts — headingLevel / showUnits 追加
* [x] src/lib/utils/cardDistribution.ts — HIERARCHY_GROUP_BY / resolveHierarchyGroupId / distributeCardsByHierarchy / buildGroupTree 拡張
* [x] src/lib/components/KanbanBoard.svelte — 「階層」選択肢・headingレベル・ユニット表示・groupCardMap 分岐
* [x] src/lib/components/KanbanGroupTree.svelte — unit ノードの小ラベル描画
* [x] src/lib/models/index.ts / src/index.ts — エクスポート追加
* [x] demo/sampleData.ts — hierarchy 付きサンプル追加
* [x] tests/unit/cardDistribution.test.ts — 階層テスト追加
* [x] npm run test:function 通過確認
* [x] npm run build 成功確認

### 修正仕様 TODO（2026-06-30 追加）

* [x] 修正 0017-1: グルーピングからセクション関連を削除し階層に一本化（BoardSettingsPanel / KanbanBoard / sampleData）
* [x] 修正 0017-2: 階層モード確認用サンプルデータ整備（demo/sampleData.ts）
* [x] npm run test:function 通過確認（修正後）
* [x] npm run build 成功確認（修正後）

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。project/plan/kaisou_my_idea.md の構想を整理し、spec hierarchy-and-card-group.spec.md と対応付けて実装方針を決定。
  データモデルは型付き階層パス + parentId を採用。markdown 解析はライブラリ外（ホスト責務）とする。
  巨大機能のため spec 1 本 + Issue 2 本に分割し、本 Issue は階層データモデルと階層グルーピングまでを範囲とする。
* 2026-06-30 — Haiku でも実装できるよう「実装仕様（詳細）」節を追加し、型定義・関数シグネチャ・対象行・テスト項目を明記。冒頭に人間向けの「背景と目的」節を追加。
* 2026-06-30 — 実装確認の結果 `kaisou_my_idea.md` とのズレ（セクショングルーピングの残置）を発見。`## 修正仕様` 節を追加し未対応のため status を closed → open に戻した。
* 2026-06-30 — ユーザー指示により本 Issue を中止（cancelled）。要求との乖離が大きく、`kaisou_my_idea.md` を再精読のうえ Issue 0019〜0027 へ細分化して再起票する。データモデルは 0019、階層グルーピングは 0020 が引き継ぐ。既存実装コードは 0019 以降の出発点として活用する。
