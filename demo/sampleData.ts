import type { CardData } from '../src/lib/models/card.js';
import type { LaneDefinition } from '../src/lib/models/lane.js';
import type { FieldDefinition } from '../src/lib/models/fieldDefinition.js';

export const sampleCards: CardData[] = [
    {
        id: 'task-001',
        title: 'APIエンドポイント設計',
        status: '未完了',
        優先度: '高',
        アサイン: 'Aさん',
        試行回数: 0,
        tags: [],
    },
    {
        id: 'task-002',
        title: 'DB設計レビュー',
        status: '未完了',
        優先度: '中',
        アサイン: 'Bさん',
        試行回数: 0,
        tags: [],
    },
    {
        id: 'task-003',
        title: 'ログイン画面実装',
        status: '進行中',
        優先度: '高',
        アサイン: 'Aさん',
        試行回数: 1,
        tags: [],
    },
    {
        id: 'task-004',
        title: 'ユニットテスト作成',
        status: '進行中',
        優先度: '低',
        アサイン: 'Cさん',
        試行回数: 0,
        tags: [],
    },
    {
        id: 'task-005',
        title: 'パフォーマンス改善',
        status: 'レビュー',
        優先度: '高',
        アサイン: 'Bさん',
        試行回数: 2,
        tags: ['一度見てもらった'],
    },
    {
        id: 'task-006',
        title: 'エラーハンドリング追加',
        status: 'レビュー',
        優先度: '中',
        アサイン: 'Aさん',
        試行回数: 1,
        tags: ['一度見てもらった'],
    },
    {
        id: 'task-007',
        title: 'デプロイ設定',
        status: '完了',
        優先度: '高',
        アサイン: 'Cさん',
        試行回数: 1,
        tags: ['一度見てもらった'],
    },
];

export const sampleLanes: LaneDefinition[] = [
    {
        id: 'todo',
        title: '未完了',
        order: 1,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: '未完了' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: '未完了' },
            { type: 'set', key: '試行回数', value: 0 },
            { type: 'set', key: 'アサイン', value: 'Aさん' },
            { type: 'array_remove', key: 'tags', value: '一度見てもらった' },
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
        id: 'review',
        title: 'レビュー',
        order: 3,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: 'レビュー' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: 'レビュー' },
            { type: 'increment', key: '試行回数', delta: 1 },
            { type: 'set', key: 'アサイン', value: 'Bさん' },
            { type: 'array_append', key: 'tags', value: '一度見てもらった' },
        ],
    },
    {
        id: 'done',
        title: '完了',
        order: 4,
        filter: {
            logic: 'and',
            conditions: [{ key: 'status', operator: 'eq', value: '完了' }],
        },
        updateRules: [
            { type: 'set', key: 'status', value: '完了' },
        ],
    },
];

export const sampleFieldDefinitions: FieldDefinition[] = [
    { key: 'title', label: 'タイトル', type: 'string' },
    { key: 'status', label: 'ステータス', type: 'string', options: ['未完了', '進行中', 'レビュー', '完了'] },
    { key: '優先度', label: '優先度', type: 'string', options: ['高', '中', '低'] },
    { key: 'アサイン', label: 'アサイン', type: 'string', options: ['Aさん', 'Bさん', 'Cさん'] },
    { key: '試行回数', label: '試行回数', type: 'number' },
    { key: 'tags', label: 'タグ', type: 'array' },
];
