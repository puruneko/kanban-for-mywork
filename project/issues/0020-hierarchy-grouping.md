id: 0020
title: 階層グルーピングと設定UI（セクショングルーピング廃止）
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
カードに階層パス（0019）を持たせたので、それを使って「見出しごと」にカードをグループ分けできるようにする。利用者は「どの見出しレベルまででまとめるか」「まとまり（ユニット）でも区切るか」を選びたい。旧来の「セクション」フィールドによるグルーピングは、この階層グルーピングに置き換えるため廃止する。

**何を実装するか**:
グループ選択コンボに「階層」を追加し、選んだときだけ右側に「heading レベル（数値±）」と「ユニット表示（チェック）」を出す。階層パスからグループ ID を作る関数と、ユニット段を小さく描く処理を入れる。旧「セクション」グルーピングの選択肢と設定（sectionDepth）は消す。

**この Issue のゴール**:
階層グルーピングが動き、heading レベルとユニット表示で表示が変わること。セクショングルーピングが UI から消えていること。

**この Issue でやらないこと**:
カード自体の表示（0021・0022）、カードグループ表示（0023〜）。

---

## Status

open

---

## Summary

階層パスを使ったグルーピング（heading レベル指定・ユニット表示）を実装し、グループ選択 UI を追加する。
旧「セクション」フィールドによるグルーピングと `sectionDepth` 設定を廃止する。
対応 spec: hierarchy-and-card-group.spec.md（BR-006〜BR-011・EDGE）。

---

## 依存関係

- 先行 Issue: 0019（hierarchy / HierarchySegment / config フィールド）。
- 後続 Issue: なし（0021 以降と独立して動作可能）。

---

## 実装仕様（詳細・この通りに実装する）

### 1. src/lib/utils/cardDistribution.ts

1-1. ファイル先頭付近で `HierarchySegment` を import する。

```typescript
import type { CardData } from '../models/card.js';
import type { HierarchySegment } from '../models/card.js';
```

1-2. 定数を追加する。

```typescript
/** groupBy にこの値が入っているとき、階層パスによるグルーピングを行う。 */
export const HIERARCHY_GROUP_BY = '__hierarchy__';
```

1-3. 階層パスからグループ ID を生成する関数を追加する。

```typescript
/**
 * カードの階層パスからグループ ID を生成する。
 * - heading 段を先頭から headingLevel 個まで採用する。
 * - showUnits=true のとき、採用済み heading の直後に連続する unit 段も採用する。
 * - 採用した段の name を ' / ' で連結したものをグループ ID とする。
 * - 採用できる段が無い場合は UNGROUPED_ID を返す。
 * - headingLevel を超えた heading 以降の段は採用しない（EDGE: heading 数 < headingLevel なら存在分のみ）。
 */
export function resolveHierarchyGroupId(
    hierarchy: HierarchySegment[] | undefined,
    headingLevel: number,
    showUnits: boolean
): string {
    if (!hierarchy || hierarchy.length === 0) return UNGROUPED_ID;
    const parts: string[] = [];
    let headingCount = 0;
    let acceptingUnits = false;
    for (const seg of hierarchy) {
        if (seg.type === 'heading') {
            if (headingCount < headingLevel) {
                parts.push(seg.name);
                headingCount++;
                acceptingUnits = true; // 採用した heading の直後の unit を受け付ける
            } else {
                break;
            }
        } else { // unit
            if (showUnits && acceptingUnits) {
                parts.push(seg.name);
            }
            // showUnits=false のときは unit を採用しない。
        }
    }
    return parts.length > 0 ? parts.join(' / ') : UNGROUPED_ID;
}
```

1-4. グループ ID の最終段が unit か heading かを判定するヘルパを追加する（ツリー描画でユニットを小さく出すため）。

```typescript
/**
 * resolveHierarchyGroupId が採用した最終段の type を返す。
 * グループ ID が UNGROUPED_ID の場合は 'heading' を返す（小ラベルにしない）。
 */
export function hierarchyGroupKind(
    hierarchy: HierarchySegment[] | undefined,
    headingLevel: number,
    showUnits: boolean
): 'heading' | 'unit' {
    if (!hierarchy) return 'heading';
    let headingCount = 0;
    let lastKind: 'heading' | 'unit' = 'heading';
    let acceptingUnits = false;
    for (const seg of hierarchy) {
        if (seg.type === 'heading') {
            if (headingCount < headingLevel) { lastKind = 'heading'; headingCount++; acceptingUnits = true; }
            else break;
        } else if (showUnits && acceptingUnits) {
            lastKind = 'unit';
        }
    }
    return lastKind;
}
```

1-5. `GroupTreeNode` 型に種別メタを追加する。

```typescript
export type GroupTreeNode = {
    readonly id: string;
    readonly hasCards: boolean;
    /** 'unit' のとき KanbanGroupTree が小さいラベルで描画する。既定 'heading'。 */
    readonly segmentKind?: 'heading' | 'unit';
    readonly children: GroupTreeNode[];
};
```

1-6. 階層グルーピングの配分関数を追加する。`distributeCardsByGroup`（既存）を参考に、グループ ID 解決を `resolveHierarchyGroupId` に差し替えたもの。グループ ID → 最終段 type のマップも返すため、戻り値はオブジェクトにする。

```typescript
export function distributeCardsByHierarchy(
    cards: CardData[],
    lanes: LaneDefinition[],
    headingLevel: number,
    showUnits: boolean,
    groups?: GroupDefinition[],
    globalFilter?: FilterGroup
): { groupCardMap: Map<string, Map<string, CardData[]>>; segmentKindById: Map<string, 'heading' | 'unit'> } {
    const sortedLanes = [...lanes].sort((a, b) => a.order - b.order);
    const filteredCards = globalFilter ? cards.filter(c => evaluateFilter(c, globalFilter)) : cards;

    const segmentKindById = new Map<string, 'heading' | 'unit'>();
    const groupIds = new Set<string>();
    for (const card of filteredCards) {
        const gid = resolveHierarchyGroupId(card.hierarchy, headingLevel, showUnits);
        groupIds.add(gid);
        segmentKindById.set(gid, hierarchyGroupKind(card.hierarchy, headingLevel, showUnits));
    }

    const sortedGroupIds = [...groupIds].sort((a, b) => {
        const ao = groups?.find(g => g.id === a)?.order ?? (a === UNGROUPED_ID ? Infinity : 999);
        const bo = groups?.find(g => g.id === b)?.order ?? (b === UNGROUPED_ID ? Infinity : 999);
        return ao - bo;
    });

    const groupCardMap = new Map<string, Map<string, CardData[]>>();
    for (const gid of sortedGroupIds) {
        const laneMap = new Map<string, CardData[]>();
        for (const lane of sortedLanes) laneMap.set(lane.id, []);
        groupCardMap.set(gid, laneMap);
    }
    for (const card of filteredCards) {
        const gid = resolveHierarchyGroupId(card.hierarchy, headingLevel, showUnits);
        const laneMap = groupCardMap.get(gid)!;
        for (const lane of sortedLanes) {
            if (evaluateFilter(card, lane.filter)) { laneMap.get(lane.id)!.push(card); break; }
        }
    }
    return { groupCardMap, segmentKindById };
}
```

1-7. `buildGroupTree` のシグネチャを拡張し、`segmentKindById` を受け取って各ノードに `segmentKind` を設定する。

```typescript
export function buildGroupTree(
    groupCardMap: Map<string, unknown>,
    groups?: GroupDefinition[],
    segmentKindById?: Map<string, 'heading' | 'unit'>
): GroupTreeNode[]
```

`_buildTreeLevel` 内でノード生成時に `segmentKind: segmentKindById?.get(childId) ?? 'heading'` を設定する。フィールドモード（既存呼び出し）は `segmentKindById` 未指定なので全て `'heading'` になり、従来挙動を保つ。

### 2. src/lib/components/KanbanBoard.svelte

2-1. import に `distributeCardsByHierarchy` と `HIERARCHY_GROUP_BY` を追加する。

2-2. ローカルステート（既存 `sectionDepth` 行付近）を追加し、`sectionDepth` は削除する。

```typescript
let headingLevel = $state<number>(config.headingLevel ?? 2);
let showUnits = $state<boolean>(config.showUnits ?? false);
// let sectionDepth = ... ← 削除
```

2-3. 階層モード判定と配分の分岐。

```typescript
const isHierarchyMode = $derived(groupBy === HIERARCHY_GROUP_BY);
const isGroupMode = $derived(!!groupBy);

const hierarchyResult = $derived(
    isHierarchyMode
        ? distributeCardsByHierarchy(cards, lanes, headingLevel, showUnits, config.groups, globalFilter)
        : null
);
const groupCardMap = $derived(
    isHierarchyMode
        ? hierarchyResult!.groupCardMap
        : isGroupMode
            ? distributeCardsByGroup(cards, lanes, groupBy!, config.groups, globalFilter /* sectionDepth 引数は削除 */)
            : new Map()
);
const groupTree = $derived(
    buildGroupTree(groupCardMap, config.groups, isHierarchyMode ? hierarchyResult!.segmentKindById : undefined)
);
```

注意: `distributeCardsByGroup` の `sectionDepth` 引数は本 Issue で廃止する。`distributeCardsByGroup` の該当パラメータと内部利用箇所（`resolveGroupId(..., sectionDepth)`）は、配列フィールドのときは深さ無制限（全要素連結）または既定 1 に固定する。**実装判断**: 後方互換のため `distributeCardsByGroup` の `sectionDepth` 引数は残してもよいが、呼び出し側からは渡さず既定 1 とする。`resolveGroupId` 自体は変更しない。

2-4. グループ選択コンボに「階層」選択肢と右側コントロールを追加する。`section` フィールドは選択肢から除外する。

```svelte
<select id="kanban-groupby-select" class="kanban-groupby-select" value={groupBy ?? ''} onchange={handleGroupByChange}>
    <option value="">なし</option>
    <option value={HIERARCHY_GROUP_BY}>階層</option>
    {#each fieldDefinitions.filter(fd => fd.key !== 'section') as fd}
        <option value={fd.key}>{fd.label}</option>
    {/each}
</select>

{#if isHierarchyMode}
    <div class="kanban-hierarchy-controls">
        <span class="kanban-groupby-label">heading</span>
        <button class="depth-btn" onclick={() => handleHeadingLevel(-1)} disabled={headingLevel <= 1} aria-label="headingレベルを下げる">−</button>
        <span class="kanban-groupby-label">{headingLevel}</span>
        <button class="depth-btn" onclick={() => handleHeadingLevel(1)} aria-label="headingレベルを上げる">＋</button>
        <label class="kanban-groupby-label kanban-units-label">
            <input type="checkbox" checked={showUnits} onchange={handleShowUnits} />
            ユニット表示
        </label>
    </div>
{/if}
```

2-5. ハンドラを追加する。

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

2-6. `currentConfig` から `sectionDepth` を削除し、`headingLevel`・`showUnits` を含める。

2-7. `.kanban-hierarchy-controls` の CSS を追加する（`.kanban-groupby` と並ぶインライン要素）。

```css
.kanban-hierarchy-controls { display: flex; align-items: center; gap: 4px; }
.kanban-units-label { display: flex; align-items: center; gap: 3px; }
```

### 3. src/lib/components/KanbanGroupTree.svelte

仮想親ヘッダーのグループ名 `.kanban-section-name` に、`node.segmentKind === 'unit'` のとき `.kanban-section-name--unit` クラスを付与する。

```svelte
<span class="kanban-section-name" class:kanban-section-name--unit={node.segmentKind === 'unit'}>{getGroupLabel(node.id)}</span>
```

```css
.kanban-section-name--unit { font-size: 0.78rem; font-weight: 600; opacity: 0.85; }
```

直接カードを持つグループ（`KanbanGroup`）側のラベルにも同様に小さく表示したい場合は、`KanbanGroupTree` から `KanbanGroup` へ `segmentKind` を渡し、`KanbanGroup` のグループラベルに同クラスを適用する。

### 4. src/lib/components/BoardSettingsPanel.svelte

「セクション表示階層」コントロール（`sectionDepth` 用の行・`isSectionGroupMode` 関連の派生・ハンドラ `handleSectionDepth`・ローカルステート `sectionDepth`）を**削除**する。グルーピング設定セクションの他コントロール（横スクロール・レーン高さ・グループ間移動）は残す。

### 5. src/lib/models/board.ts

`sectionDepth?: number;` を削除する（0019 で追加した他フィールドは残す）。`distributeCardsByGroup` 等で型エラーが出ないことを確認する。

### 6. エクスポート src/index.ts

Utils 節に追加する。

```typescript
export {
    distributeCardsByHierarchy,
    resolveHierarchyGroupId,
    HIERARCHY_GROUP_BY,
} from "./lib/utils/cardDistribution.js"
```

### 7. demo/sampleData.ts

- `sampleFieldDefinitions` から `{ key: 'section', ... }` 行を削除する。
- サンプルカードに `hierarchy` を付与する（最低 2 セクション・各セクション内に複数ユニット）。`section` フィールドは削除してよい。
- `sampleGroups`（section 系グループ定義）は階層パスのグループ ID（` / ` 連結）に一致する形へ更新するか、未定義のまま自動グループ名に任せる。

---

## 完了条件 / 検証

- グループ選択で「階層」を選ぶと heading レベル±・ユニット表示チェックが現れる。
- heading レベルを変えるとグループの粒度が変わる。ユニット表示 ON でユニット段の小さいグループが heading 直下に現れる。
- グループ選択に「セクション」が無い。設定パネルに「セクション表示階層」が無い。
- `npm run test:function`（cardDistribution.test.ts に階層ケース追加）通過。
- `npm run build` 成功。

---

## TODO

* [x] project/issues/0020-...md 作成
* [x] cardDistribution.ts — HIERARCHY_GROUP_BY / resolveHierarchyGroupId / hierarchyGroupKind（export）/ distributeCardsByHierarchy（戻り値キー groupCardMap に統一）/ GroupTreeNode.segmentKind / buildGroupTree 拡張
* [x] KanbanBoard.svelte — 階層モード・配分分岐・コンボ選択肢・heading/ユニットコントロール・section 除外・sectionDepth 削除
* [x] KanbanGroupTree.svelte — unit ノードの小ラベル（kanban-section-name--unit）
* [x] BoardSettingsPanel.svelte — セクション表示階層コントロール削除済み
* [x] board.ts — sectionDepth 削除
* [x] src/index.ts — hierarchyGroupKind エクスポート追加
* [x] demo/sampleData.ts — section 削除・hierarchy 付与済み
* [x] tests/unit/cardDistribution.test.ts — resolveHierarchyGroupId / distributeCardsByHierarchy のテスト（groupCardMap キー対応）
* [x] npm run test:function 通過確認（124 passed）
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-30 — Issue 作成。中止 0017 の階層グルーピング範囲を再起票。`kaisou_my_idea.md`「セクション関連は削除」を反映し、グルーピング選択肢から section を除外し sectionDepth を廃止する方針を明記。
