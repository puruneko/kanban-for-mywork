import type { CardData } from './card.js';

/**
 * レーンにドロップされたカードへの更新操作。
 * 8種類の操作をdiscriminated unionで定義。
 */
export type UpdateOperation =
    | { type: 'set'; key: string; value: unknown }
    | { type: 'increment'; key: string; delta: number }
    | { type: 'decrement'; key: string; delta: number }
    | { type: 'delete'; key: string }
    | { type: 'array_append'; key: string; value: unknown }
    | { type: 'array_remove'; key: string; value: unknown }
    | { type: 'toggle'; key: string }
    | { type: 'clear'; key: string };

/** ルール適用時の警告（型不一致など） */
export type RuleWarning = {
    operation: UpdateOperation;
    cardId: string;
    message: string;
};

/** applyUpdateRulesの戻り値 */
export type RuleApplicationResult = {
    card: CardData;
    warnings: RuleWarning[];
};
