/**
 * 階層パスの 1 段。
 * heading（セクション）は level を持ち、unit（ユニット）は持たない。
 */
export type HierarchySegment =
    | { type: 'heading'; level: number; name: string }
    | { type: 'unit'; name: string };

/**
 * カードデータの最小制約。
 * id のみ必須。hierarchy / parentId は階層・カードグループ機能で使う任意フィールド。
 * それ以外のフィールドは利用側が自由に定義できる。
 */
export type CardData = {
    readonly id: string;
    /** セクション/ユニットの順序付き階層パス。未設定可。 */
    hierarchy?: HierarchySegment[];
    /** カードグループ親子関係。サブカードは親カードの id を持つ。未設定可。 */
    parentId?: string;
    [key: string]: unknown;
};
