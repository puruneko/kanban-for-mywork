id: 0008
title: デモアプリ作成
status: closed
type: feature
priority: medium
assignee: unassigned
created: 2026-04-03
updated: 2026-04-03
related_specs: []
related_decisions: []
related_tasks: []

---

## 1. Background

ライブラリの利用例として、demo/ フォルダにサンプルアプリを作成する。
npm run demo で起動し、手動での動作確認に使用する。

---

## 2. Expected Behavior

- タスク管理のkanbanが動作する
- レーン構成: 未完了 → 進行中 → レビュー → 完了
- カードのDnD移動で更新ルールが適用される動作が確認できる
- グローバルフィルタの動作が確認できる
- タグ操作（追加・削除）、数値インクリメントの動作が確認できる

---

## 3. Non-Goals

- 本番利用に耐えるデザイン
- データ永続化（ページリロードでリセットでOK）

---

## 4. Constraints

- demo/ 以下に配置
- ライブラリのpublic APIのみ使用（内部モジュールを直接importしない）

---

## 5. Acceptance Criteria

* [ ] demo/App.svelte — メインデモ画面
* [ ] demo/sampleData.ts — サンプルカードデータ（日本語タスク）
* [ ] 4レーン構成:
  * [ ] 未完了: filter={status:eq:未完了}, updateRules=[set status:未完了, set 試行回数:0, array_remove tags:一度見てもらった]
  * [ ] 進行中: filter={status:eq:進行中}, updateRules=[set status:進行中]
  * [ ] レビュー: filter={status:eq:レビュー}, updateRules=[set status:レビュー, increment 試行回数:+1, set アサイン:Bさん, array_append tags:一度見てもらった]
  * [ ] 完了: filter={status:eq:完了}, updateRules=[set status:完了]
* [ ] カスタムカードSnippetでタイトル・ステータス・タグ・試行回数を表示
* [ ] DnD移動時のonCardMoveハンドラでcards配列を更新
* [ ] グローバルフィルタUIが動作
* [ ] npm run demo で起動確認

---

## 6. Implementation Notes

### サンプルカードデータ例
```typescript
const sampleCards: CardData[] = [
  { id: '1', title: 'APIエンドポイント設計', status: '未完了', 優先度: '高', アサイン: 'Aさん', 試行回数: 0, tags: [] },
  { id: '2', title: 'DB設計レビュー', status: '進行中', 優先度: '中', アサイン: 'Bさん', 試行回数: 1, tags: [] },
  { id: '3', title: 'ログイン画面実装', status: 'レビュー', 優先度: '高', アサイン: 'Cさん', 試行回数: 2, tags: ['一度見てもらった'] },
  // ...
];
```

---

## 7. Definition of Done

* [ ] npm run demo で起動
* [ ] DnD移動・更新ルール適用が視覚的に確認可能
* [ ] タグ追加/削除・インクリメントの動作が確認可能
