/**
 * フィールドのスキーマ定義。
 * 利用側がKanbanBoardに渡すことで、フィルタUIや更新ルールUIでキーの候補を提示できる。
 */
export type FieldDefinition = {
    key: string;
    label: string;
    type: 'string' | 'number' | 'boolean' | 'array' | 'date';
    /** 選択肢がある場合（enumライクなフィールド）のサジェスト値 */
    options?: unknown[];
};
