import type { CardData } from '../models/card.js';
import type { FilterCondition, FilterGroup, ComparisonOperator } from '../models/filter.js';
import { isFilterGroup } from '../models/filter.js';

/**
 * カードがフィルタ条件に合致するかを評価する。純粋関数。
 */
export function evaluateFilter(card: CardData, filter: FilterGroup): boolean {
    return evaluateGroup(card, filter);
}

function evaluateGroup(card: CardData, group: FilterGroup): boolean {
    if (group.logic === 'and') {
        return group.conditions.every(cond =>
            isFilterGroup(cond) ? evaluateGroup(card, cond) : evaluateCondition(card, cond)
        );
    } else {
        return group.conditions.some(cond =>
            isFilterGroup(cond) ? evaluateGroup(card, cond) : evaluateCondition(card, cond)
        );
    }
}

function evaluateCondition(card: CardData, condition: FilterCondition): boolean {
    const fieldValue = card[condition.key];
    return applyOperator(fieldValue, condition.operator, condition.value);
}

function applyOperator(
    fieldValue: unknown,
    operator: ComparisonOperator,
    conditionValue: unknown
): boolean {
    switch (operator) {
        case 'eq':
            return fieldValue === conditionValue;

        case 'neq':
            return fieldValue !== conditionValue;

        case 'gt':
            if (typeof fieldValue !== 'number' || typeof conditionValue !== 'number') return false;
            return fieldValue > conditionValue;

        case 'gte':
            if (typeof fieldValue !== 'number' || typeof conditionValue !== 'number') return false;
            return fieldValue >= conditionValue;

        case 'lt':
            if (typeof fieldValue !== 'number' || typeof conditionValue !== 'number') return false;
            return fieldValue < conditionValue;

        case 'lte':
            if (typeof fieldValue !== 'number' || typeof conditionValue !== 'number') return false;
            return fieldValue <= conditionValue;

        case 'contains':
            return String(fieldValue).includes(String(conditionValue));

        case 'not_contains':
            return !String(fieldValue).includes(String(conditionValue));

        case 'starts_with':
            return String(fieldValue).startsWith(String(conditionValue));

        case 'ends_with':
            return String(fieldValue).endsWith(String(conditionValue));

        case 'is_empty':
            return (
                fieldValue === undefined ||
                fieldValue === null ||
                fieldValue === '' ||
                (Array.isArray(fieldValue) && fieldValue.length === 0)
            );

        case 'is_not_empty':
            return !(
                fieldValue === undefined ||
                fieldValue === null ||
                fieldValue === '' ||
                (Array.isArray(fieldValue) && fieldValue.length === 0)
            );

        case 'array_includes':
            if (!Array.isArray(fieldValue)) return false;
            return fieldValue.includes(conditionValue);

        case 'array_not_includes':
            if (!Array.isArray(fieldValue)) return true;
            return !fieldValue.includes(conditionValue);
    }
}
