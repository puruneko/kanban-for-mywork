import type { CardData } from '../models/card.js';
import type { UpdateOperation, RuleApplicationResult, RuleWarning } from '../models/updateRule.js';

/**
 * カードに更新ルールを逐次適用し、新しいカードと警告を返す。
 * 元のカードは変更しない（イミュータブル）。
 */
export function applyUpdateRules(
    card: CardData,
    rules: UpdateOperation[]
): RuleApplicationResult {
    const warnings: RuleWarning[] = [];
    let current: CardData = { ...card };

    for (const op of rules) {
        const result = applyOperation(current, op);
        current = result.card;
        warnings.push(...result.warnings);
    }

    return { card: current, warnings };
}

function applyOperation(
    card: CardData,
    op: UpdateOperation
): RuleApplicationResult {
    const warnings: RuleWarning[] = [];

    switch (op.type) {
        case 'set': {
            return {
                card: { ...card, [op.key]: op.value },
                warnings,
            };
        }

        case 'increment': {
            const current = card[op.key];
            if (current !== undefined && typeof current !== 'number') {
                warnings.push({
                    operation: op,
                    cardId: card.id,
                    message: `increment: フィールド "${op.key}" が数値ではありません (${typeof current})`,
                });
                return { card, warnings };
            }
            const base = typeof current === 'number' ? current : 0;
            return { card: { ...card, [op.key]: base + op.delta }, warnings };
        }

        case 'decrement': {
            const current = card[op.key];
            if (current !== undefined && typeof current !== 'number') {
                warnings.push({
                    operation: op,
                    cardId: card.id,
                    message: `decrement: フィールド "${op.key}" が数値ではありません (${typeof current})`,
                });
                return { card, warnings };
            }
            const base = typeof current === 'number' ? current : 0;
            return { card: { ...card, [op.key]: base - op.delta }, warnings };
        }

        case 'delete': {
            if (!(op.key in card)) {
                return { card, warnings };
            }
            const { [op.key]: _removed, ...rest } = card;
            return { card: { ...rest } as CardData, warnings };
        }

        case 'array_append': {
            const current = card[op.key];
            if (current !== undefined && !Array.isArray(current)) {
                warnings.push({
                    operation: op,
                    cardId: card.id,
                    message: `array_append: フィールド "${op.key}" が配列ではありません (${typeof current})`,
                });
                return { card, warnings };
            }
            const arr = Array.isArray(current) ? current : [];
            return { card: { ...card, [op.key]: [...arr, op.value] }, warnings };
        }

        case 'array_remove': {
            const current = card[op.key];
            if (!Array.isArray(current)) {
                return { card, warnings };
            }
            const idx = current.indexOf(op.value);
            if (idx === -1) {
                return { card, warnings };
            }
            const newArr = [...current.slice(0, idx), ...current.slice(idx + 1)];
            return { card: { ...card, [op.key]: newArr }, warnings };
        }

        case 'toggle': {
            const current = card[op.key];
            if (current !== undefined && typeof current !== 'boolean') {
                warnings.push({
                    operation: op,
                    cardId: card.id,
                    message: `toggle: フィールド "${op.key}" がbooleanではありません (${typeof current})`,
                });
                return { card, warnings };
            }
            const base = typeof current === 'boolean' ? current : false;
            return { card: { ...card, [op.key]: !base }, warnings };
        }

        case 'clear': {
            return { card: { ...card, [op.key]: null }, warnings };
        }
    }
}
