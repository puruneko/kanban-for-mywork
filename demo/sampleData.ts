import type { CardData } from '../src/lib/models/card.js';
import type { LaneDefinition } from '../src/lib/models/lane.js';
import type { FieldDefinition } from '../src/lib/models/fieldDefinition.js';
import type { GroupDefinition } from '../src/lib/models/group.js';

/**
 * Issue 0017 / 0018 動作確認用サンプルデータ
 *
 * 階層構造:
 *   H1: プロジェクトA
 *     H2: 企画フェーズ  / unit: 要件定義, 設計
 *     H2: 開発フェーズ  / unit: フロントエンド, バックエンド
 *   H1: プロジェクトB
 *     H2: リリース準備  / unit: テスト, デプロイ
 *     H2: 運用          / unit: 監視
 *
 * 親子関係（0018 カードグループ表示の確認用）:
 *   req-001（要件定義書作成）
 *     ├── req-001-a（ユーザーヒアリング）
 *     │     ├── req-001-a-i （ヒアリングシート準備）
 *     │     └── req-001-a-ii（ヒアリング実施）
 *     ├── req-001-b（競合調査）
 *     └── req-001-c（要件一覧ドラフト）
 *   des-001（システム設計書作成）
 *     ├── des-001-a（DB 設計）
 *     └── des-001-b（API 設計）
 *   qa-001（結合テスト）
 *     ├── qa-001-a（テストケース作成）
 *     └── qa-001-b（テスト実行）
 */
export const sampleCards: CardData[] = [

    // ─────────────────────────────────────────────────────────
    // プロジェクトA / 企画フェーズ / 要件定義
    // ─────────────────────────────────────────────────────────
    {
        id: 'req-001',
        title: '要件定義書作成',
        status: '進行中',
        担当者: '山田',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
        description: 'ヒアリング結果（req-001-a）を反映し、6月30日までに企画部レビューへ提出する。競合調査（req-001-b）の結果も要件一覧ドラフトに統合すること。',
    },
    {
        id: 'req-001-a',
        title: 'ユーザーヒアリング',
        status: '完了',
        担当者: '山田',
        parentId: 'req-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
    },
    {
        id: 'req-001-a-i',
        title: 'ヒアリングシート準備',
        status: '完了',
        担当者: '鈴木',
        parentId: 'req-001-a',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
    },
    {
        id: 'req-001-a-ii',
        title: 'ヒアリング実施',
        status: '完了',
        担当者: '山田',
        parentId: 'req-001-a',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
    },
    {
        id: 'req-001-b',
        title: '競合調査',
        status: '進行中',
        担当者: '鈴木',
        parentId: 'req-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
    },
    {
        id: 'req-001-c',
        title: '要件一覧ドラフト',
        status: '未着手',
        担当者: '山田',
        parentId: 'req-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '要件定義' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトA / 企画フェーズ / 設計
    // ─────────────────────────────────────────────────────────
    {
        id: 'des-001',
        title: 'システム設計書作成',
        status: '未着手',
        担当者: '佐藤',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '設計' },
        ],
    },
    {
        id: 'des-001-a',
        title: 'DB 設計',
        status: '未着手',
        担当者: '佐藤',
        parentId: 'des-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '設計' },
        ],
    },
    {
        id: 'des-001-b',
        title: 'API 設計',
        status: '未着手',
        担当者: '田中',
        parentId: 'des-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '企画フェーズ' },
            { type: 'unit', name: '設計' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトA / 開発フェーズ / フロントエンド
    // ─────────────────────────────────────────────────────────
    {
        id: 'fe-001',
        title: 'UI 実装',
        status: '未着手',
        担当者: '鈴木',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '開発フェーズ' },
            { type: 'unit', name: 'フロントエンド' },
        ],
    },
    {
        id: 'fe-002',
        title: 'E2E テスト追加',
        status: '未着手',
        担当者: '鈴木',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '開発フェーズ' },
            { type: 'unit', name: 'フロントエンド' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトA / 開発フェーズ / バックエンド
    // ─────────────────────────────────────────────────────────
    {
        id: 'be-001',
        title: 'API 実装',
        status: '進行中',
        担当者: '田中',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '開発フェーズ' },
            { type: 'unit', name: 'バックエンド' },
        ],
    },
    {
        id: 'be-002',
        title: 'DB 移行スクリプト',
        status: '完了',
        担当者: '佐藤',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトA' },
            { type: 'heading', level: 2, name: '開発フェーズ' },
            { type: 'unit', name: 'バックエンド' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトB / リリース準備 / テスト
    // ─────────────────────────────────────────────────────────
    {
        id: 'qa-001',
        title: '結合テスト',
        status: '進行中',
        担当者: '山田',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: 'リリース準備' },
            { type: 'unit', name: 'テスト' },
        ],
    },
    {
        id: 'qa-001-a',
        title: 'テストケース作成',
        status: '完了',
        担当者: '鈴木',
        parentId: 'qa-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: 'リリース準備' },
            { type: 'unit', name: 'テスト' },
        ],
    },
    {
        id: 'qa-001-b',
        title: 'テスト実行',
        status: '進行中',
        担当者: '山田',
        parentId: 'qa-001',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: 'リリース準備' },
            { type: 'unit', name: 'テスト' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトB / リリース準備 / デプロイ
    // ─────────────────────────────────────────────────────────
    {
        id: 'dep-001',
        title: '本番環境デプロイ',
        status: '未着手',
        担当者: '田中',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: 'リリース準備' },
            { type: 'unit', name: 'デプロイ' },
        ],
    },
    {
        id: 'dep-002',
        title: 'ロールバック手順確認',
        status: '未着手',
        担当者: '佐藤',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: 'リリース準備' },
            { type: 'unit', name: 'デプロイ' },
        ],
    },

    // ─────────────────────────────────────────────────────────
    // プロジェクトB / 運用 / 監視
    // ─────────────────────────────────────────────────────────
    {
        id: 'ops-001',
        title: '監視ダッシュボード設定',
        status: '完了',
        担当者: '佐藤',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: '運用' },
            { type: 'unit', name: '監視' },
        ],
    },
    {
        id: 'ops-002',
        title: 'アラート設定',
        status: '完了',
        担当者: '田中',
        hierarchy: [
            { type: 'heading', level: 1, name: 'プロジェクトB' },
            { type: 'heading', level: 2, name: '運用' },
            { type: 'unit', name: '監視' },
        ],
    },
];

export const sampleLanes: LaneDefinition[] = [
    {
        id: 'todo',
        title: '未着手',
        order: 1,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: '未着手' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: '未着手' },
        ],
    },
    {
        id: 'wip',
        title: '進行中',
        order: 2,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: '進行中' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: '進行中' },
        ],
    },
    {
        id: 'done',
        title: '完了',
        order: 3,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: '完了' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: '完了' },
        ],
    },
];

/**
 * 階層グルーピング（heading 2 レベル）に対応したグループ定義。
 * グループ ID は resolveHierarchyGroupId が生成する 'H1 / H2' 形式に合わせる。
 */
export const sampleGroups: GroupDefinition[] = [
    { id: 'プロジェクトA / 企画フェーズ', label: 'A: 企画フェーズ', order: 1 },
    { id: 'プロジェクトA / 開発フェーズ', label: 'A: 開発フェーズ', order: 2 },
    { id: 'プロジェクトB / リリース準備', label: 'B: リリース準備', order: 3 },
    { id: 'プロジェクトB / 運用',         label: 'B: 運用',         order: 4 },
];

export const sampleFieldDefinitions: FieldDefinition[] = [
    { key: 'title',  label: 'タイトル',   type: 'string' },
    { key: 'status', label: 'ステータス', type: 'string', options: ['未着手', '進行中', '完了'] },
    { key: '担当者', label: '担当者',     type: 'string', options: ['山田', '鈴木', '佐藤', '田中'] },
];
