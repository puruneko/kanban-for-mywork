// Components
export { default as KanbanBoard } from './lib/components/KanbanBoard.svelte';
export { default as KanbanLane } from './lib/components/KanbanLane.svelte';
export { default as KanbanCard } from './lib/components/KanbanCard.svelte';
export { default as FilterBar } from './lib/components/FilterBar.svelte';
export { default as FilterBuilder } from './lib/components/FilterBuilder.svelte';
export { default as LaneDefinitionBar } from './lib/components/LaneDefinitionBar.svelte';
export { default as UpdateRuleEditor } from './lib/components/UpdateRuleEditor.svelte';

// Models
export type { CardData } from './lib/models/card.js';
export type { UpdateOperation, RuleWarning, RuleApplicationResult } from './lib/models/updateRule.js';
export type { ComparisonOperator, FilterCondition, FilterGroup } from './lib/models/filter.js';
export { isFilterGroup } from './lib/models/filter.js';
export type { LaneDefinition } from './lib/models/lane.js';
export type { KanbanBoardConfig } from './lib/models/board.js';
export type { CardMoveEvent, ConfigChangeEvent, FilterChangeEvent } from './lib/models/events.js';
export type { FieldDefinition } from './lib/models/fieldDefinition.js';

// Utils
export { applyUpdateRules } from './lib/utils/ruleEngine.js';
export { evaluateFilter } from './lib/utils/filterEvaluator.js';
export { distributeCards } from './lib/utils/cardDistribution.js';
