# カード description プロパティの新設とホバー時ツールチップ表示

## Status

closed

---

## Summary

`CardData` の任意フィールドとして `description` を活用し、カードにマウスオーバーして指定時間（N ms）経過後にその内容を補足情報としてツールチップ表示する機能を追加する。ツールチップは他のカードの表示を妨げず、`position: fixed` によってスクロール・overflow コンテナの制約を受けない形で表示されなければならない。

---

## Current Direction

### 要件

- カードの `description` フィールドが文字列かつ非空のとき、ホバーツールチップを表示しなければならない。
- ホバー後にツールチップが表示されるまでの遅延時間は `KanbanBoardConfig.tooltipDelay`（単位: ms）で設定しなければならない。
- `tooltipDelay` が未設定の場合は 600 ms をデフォルト値として使用しなければならない。
- ツールチップは `position: fixed` で配置し、`overflow: hidden/auto` の祖先要素によって切り取られてはならない。
- ツールチップは `pointer-events: none` とし、他のカード・レーンへのマウスイベントを阻害してはならない。
- ツールチップはカードの右側に優先配置し、右端に収まらない場合は左側に配置しなければならない。
- カードがドラッグ開始した場合はツールチップを即座に非表示にしなければならない。
- `description` フィールドが存在しないカード、または文字列以外の値を持つカードは、ツールチップを表示してはならない。

### 実装方針

- `src/lib/models/board.ts` に `tooltipDelay?: number` を追加する。
- `src/lib/context/boardContext.ts` を新設し、`KanbanBoard` → `KanbanCard` への設定伝達に使用する。
- `src/lib/components/KanbanBoard.svelte` でボードコンテキストを設定する。
- `src/lib/components/KanbanCard.svelte` にホバー遅延ロジックとツールチップ UI を実装する。
- デモ用サンプルデータ（`demo/sampleData.ts`）の複数カードに `description` フィールドを追加する。

---

## TODO

* [x] `KanbanBoardConfig` に `tooltipDelay?: number` を追加する
* [x] `src/lib/context/boardContext.ts` を新設する
* [x] `KanbanBoard.svelte` でボードコンテキストを設定する
* [x] `KanbanCard.svelte` にホバー遅延ロジックとツールチップ UI を実装する
* [x] `demo/sampleData.ts` の一部カードに `description` を追加する
* [x] E2E テストを追加する
* [x] 全テスト合格を確認する

---

## Notes (Append Only)

* 2026-06-27 — 起票。ユーザー指示: `description` プロパティ新設、マウスオーバー後 N ms でツールチップ表示。表示は他カードを邪魔しない方式。実装着手。
* 2026-06-27 — 実装完了。`src/lib/models/board.ts` に `tooltipDelay?: number`（デフォルト 400ms）を追加。`src/lib/context/boardContext.ts` を新設しボード設定をコンテキスト経由で `KanbanCard` へ伝達。`KanbanCard.svelte` に `onmouseenter`/`onmouseleave` + `setTimeout` でホバー遅延ロジックを実装。ツールチップは `position: fixed`・`pointer-events: none`・`z-index: 9999` で他カードへの干渉ゼロ。右端ではみ出す場合は左側フリップ。`demo/sampleData.ts` の 5 カードに `description` を追加。E2E テスト 5 件追加。全 29 テスト合格。
* 2026-06-27 — ユーザー追加指示: ホバー遅延を設定UIで変更可能にし、デフォルトを 400ms に変更。`BoardSettingsPanel.svelte` に「ホバー遅延」ステッパー（100ms 刻み、最小 100ms）を追加。`KanbanBoard.svelte` の `boardCtx` をゲッター方式のリアクティブなオブジェクトへ変更し、設定変更が `KanbanCard` へ即時伝達されるよう修正。全 29 テスト合格。
* 2026-06-27 — tooltip 表示不具合の修正。Obsidian の shadow DOM 内では祖先要素の `transform` によって `position: fixed` の基準座標がずれるため、Svelte テンプレート内のツールチップ要素を廃止し `document.body` へ直接 DOM を追加する方式に変更。`getComputedStyle` で shadow DOM 内の CSS 変数値を取得して inline style として適用。コンポーネント破棄時に `$effect` cleanup で確実に除去。
