id: 0002
title: プロジェクト初期化（ビルド環境構築）
status: closed
type: chore
priority: high
assignee: unassigned
created: 2026-04-03
updated: 2026-04-03
related_specs: []
related_decisions: []
related_tasks: []

---

## 1. Background

ライブラリ開発に必要なビルド環境・設定ファイルが存在しない。
calendar-for-myworkの構成を参考に、Svelte 5 + TypeScript + Vite のライブラリプロジェクトを構築する。

---

## 2. Expected Behavior

- `npm install` で依存関係がインストールできる
- `npm run dev` / `npm run demo` でdemoアプリが起動する
- `npm run build` でライブラリがdist/にビルドされる
- `npm run test:function` でVitestが実行できる（テストは空でもOK）
- `npm run test:e2e` でPlaywrightが実行できる（テストは空でもOK）

---

## 3. Non-Goals

- 実際のコンポーネントやロジックの実装
- デモアプリの内容作成

---

## 4. Constraints

- calendar-for-myworkのvite.config.ts, svelte.config.js, tsconfig.json構成を踏襲
- Svelte 5（runes対応）
- ESM module形式
- ライブラリモードビルド（entry: src/index.ts, external: svelte）

---

## 5. Acceptance Criteria

* [ ] package.json 作成（name: svelte-kanban-lib, type: module, peerDependencies: svelte ^5.0.0）
* [ ] vite.config.ts 作成（library mode, dev root: demo/）
* [ ] svelte.config.js 作成（vitePreprocess）
* [ ] tsconfig.json 作成（strict, ES2020, declaration）
* [ ] playwright.config.ts 作成
* [ ] src/index.ts 作成（空バレル）
* [ ] demo/index.html + demo/main.ts + demo/App.svelte 作成（最小構成）
* [ ] tests/unit/.gitkeep, tests/e2e/.gitkeep 作成
* [ ] npm install 成功
* [ ] npm run dev 起動確認
* [ ] npm run build 成功

---

## 6. Implementation Notes

- dependencies: svelte-dnd-action
- devDependencies: svelte, @sveltejs/vite-plugin-svelte, vite, typescript, vitest, @playwright/test
- npm scripts: dev, build, demo, test:function, test:e2e

---

## 7. Definition of Done

* [ ] 全Acceptance Criteria達成
* [ ] ビルドエラーなし
