/**
 * グループ（所属）定義。
 * id は groupBy フィールドの実際の値と一致する必要がある。
 */
export type GroupDefinition = {
    readonly id: string;
    label: string;
    order: number;
};
