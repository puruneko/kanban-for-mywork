id: 0012
title: セクション階層によるカード分類とネスト表示
status: closed
type: feature
priority: high
assignee: unassigned
created: 2026-06-25
updated: 2026-06-25
related_specs: []
related_decisions: []
related_tasks: []

---

## Status

open

---

## Summary

グループの「プロジェクト」概念を廃止し「セクション」に統一する。
セクションはカードの任意フィールドとして配列（階層リスト）で保持する。
グルーピングをセクションに設定した場合、表示する階層の深さを設定で指定できる（最小値1、既定値2）。

---

## Current Direction

- `CardData` の `project` フィールドを廃止し、`section: string[]` に置き換える
- `KanbanBoardConfig` に `sectionDepth?: number`（最小 1、既定 2）を追加
- `distributeCardsByGroup` にセクション深度パラメータを追加し、配列値のフィールドに対応する
  - 配列の場合: `val.slice(0, depth).join(' / ')` をグループ ID とする
  - 非配列の場合: 従来通り `String(val)` を使用
- `BoardSettingsPanel.svelte` に「セクション表示階層」の数値コントロールを追加
  - `config.groupBy === 'section'` かつグループモード時のみ表示
- サンプルデータを 2 階層のセクション体系に更新
  - 大分類: 施設・環境管理 / 人事・労務管理 / 契約・調達管理 / イベント・渉外
  - 小分類: 旧プロジェクト名を階層の第 2 レベルに対応させる

---

## TODO

* [x] project/issues/0012-section-hierarchy.md 作成
* [x] src/lib/models/board.ts — sectionDepth 追加
* [x] src/lib/utils/cardDistribution.ts — 配列グループ ID 解決ロジック追加（depth 対応）
* [x] src/lib/components/BoardSettingsPanel.svelte — セクション階層コントロール追加
* [x] src/lib/components/KanbanBoard.svelte — sectionDepth ローカルステート追加・distributeCardsByGroup に渡す
* [x] demo/sampleData.ts — project → section 配列に変更・sampleGroups を section 系に更新
* [x] tests/unit/cardDistribution.test.ts — 配列グループID・depth のテスト追加
* [x] npm run test:function 通過確認（93件）
* [x] npm run build 成功確認

---

## Notes (Append Only)

* 2026-06-25 — Issue 作成。ユーザー要件を整理し実装方針を決定。
  グループ ID のフォーマット: 深度 2 で section=['施設・環境管理', 'オフィス移転'] の場合
  → '施設・環境管理 / オフィス移転'。深度 1 なら → '施設・環境管理'。
  既存の GroupDefinition 型は変更不要（id が section パスに一致すれば label/order を参照する）。

* 2026-06-25 — バグ修正（ユーザー報告）。
  問題: sectionDepth=1 のとき、depth=2 用の GroupDefinition（例: '施設・環境管理 / オフィス移転'）
  が空グループとして表示されていた。
  原因: distributeCardsByGroup がプリ定義グループを groupIds に無条件追加していた。
  修正: GroupDefinition はラベル・順序の参照専用にし、groupIds はカードから自動検出のみとした。
  追加: グループヘッダーに親パス表示を追加。depth=2 以上のとき「施設・環境管理」が
  小さい灰色テキストでグループ名の上に表示される。KanbanGroup に groupPath?: string を追加。
