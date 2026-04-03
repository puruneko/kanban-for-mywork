/**
 * フィルタ評価で使用する比較演算子。
 */
export type ComparisonOperator =
    | 'eq'
    | 'neq'
    | 'gt'
    | 'gte'
    | 'lt'
    | 'lte'
    | 'contains'
    | 'not_contains'
    | 'starts_with'
    | 'ends_with'
    | 'is_empty'
    | 'is_not_empty'
    | 'array_includes'
    | 'array_not_includes';

/** 単一フィルタ条件 */
export type FilterCondition = {
    key: string;
    operator: ComparisonOperator;
    value?: unknown;
};

/**
 * フィルタグループ（再帰的なAND/OR構造）。
 * conditionsにはFilterConditionまたはFilterGroupをネストできる。
 */
export type FilterGroup = {
    logic: 'and' | 'or';
    conditions: (FilterCondition | FilterGroup)[];
};

/** FilterGroupかどうかを判別するtype guard */
export function isFilterGroup(
    condition: FilterCondition | FilterGroup
): condition is FilterGroup {
    return 'logic' in condition && 'conditions' in condition;
}
