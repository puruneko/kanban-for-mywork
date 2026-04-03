/**
 * カードデータの最小制約。
 * idのみ必須で、それ以外のフィールドは利用側が自由に定義できる。
 */
export type CardData = {
    readonly id: string;
    [key: string]: unknown;
};
