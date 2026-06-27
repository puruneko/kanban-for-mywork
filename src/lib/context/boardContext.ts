export const BOARD_CONTEXT_KEY = Symbol('kanban-board');

export type BoardContext = {
    readonly tooltipDelay: number;
};
