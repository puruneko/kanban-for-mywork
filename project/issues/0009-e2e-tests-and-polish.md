id: 0009
title: E2Eテスト・仕上げ
status: closed
type: chore
priority: medium
assignee: unassigned
created: 2026-04-03
updated: 2026-04-03
related_specs: []
related_decisions: []
related_tasks: []

---

## 1. Background

Playwright E2Eテストを作成し、ライブラリ全体の統合動作を検証する。
CSSカスタムプロパティによるテーマ対応、バレルエクスポートの整備も行う。

---

## 2. Expected Behavior

- E2Eテストがデモアプリ上でDnD操作・フィルタ適用・レーン移動を自動検証
- CSSカスタムプロパティで利用側がスタイルをオーバーライド可能
- src/index.ts から全public APIが正しくエクスポートされる

---

## 3. Non-Goals

- 新機能の追加
- パフォーマンス最適化

---

## 4. Constraints

- Playwright chromium のみ
- デモアプリをテスト対象とする
- テストはユーザー操作のみ再現（内部構造に依存しない）

---

## 5. Acceptance Criteria

* [ ] tests/e2e/kanban-board.spec.ts
  * [ ] ボード初期表示: 各レーンに正しいカードが配分されている
  * [ ] DnD: カードをドラッグして別レーンにドロップ→更新ルールが適用される
  * [ ] フィルタ: グローバルフィルタ設定→表示カードが制限される
  * [ ] タグ操作: レーン移動でタグが追加/削除される
  * [ ] インクリメント: レーン移動で数値がインクリメントされる
* [ ] CSSカスタムプロパティ定義
  * [ ] --kanban-lane-width
  * [ ] --kanban-lane-gap
  * [ ] --kanban-card-gap
  * [ ] --kanban-bg, --kanban-lane-bg, --kanban-card-bg
  * [ ] その他必要に応じて追加
* [ ] src/index.ts バレルエクスポート最終確認
  * [ ] 全コンポーネント
  * [ ] 全型定義
  * [ ] 全ユーティリティ関数
* [ ] npm run test:e2e 全テスト通過
* [ ] npm run build 成功

---

## 6. Implementation Notes

### E2Eテスト方針
- demoアプリのdev serverを自動起動
- Playwrightのlocator + drag-and-drop APIでDnD操作
- カード内容のテキスト検証で更新ルール適用を確認
- フィルタUI操作→カード表示数の変化を検証

### CSSカスタムプロパティ
KanbanBoard.svelteのルート要素にデフォルト値を設定。
利用側は親要素またはグローバルCSSで上書き可能。

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] npm run test:e2e 通過
* [ ] npm run test:function 通過
* [ ] npm run build 成功
