import { describe, it, expect } from 'vitest';
import { distributeCards, distributeCardsByGroup, distributeCardsByHierarchy, buildGroupTree, resolveGroupId, resolveHierarchyGroupId, UNGROUPED_ID } from '../../src/lib/utils/cardDistribution.js';
import type { CardData, HierarchySegment } from '../../src/lib/models/card.js';
import type { LaneDefinition } from '../../src/lib/models/lane.js';
import type { FilterGroup } from '../../src/lib/models/filter.js';
import type { GroupDefinition } from '../../src/lib/models/group.js';

const cards: CardData[] = [
    { id: 'c1', status: '未完了', priority: '高' },
    { id: 'c2', status: '進行中', priority: '低' },
    { id: 'c3', status: 'レビュー', priority: '高' },
    { id: 'c4', status: '完了', priority: '低' },
    { id: 'c5', status: '未完了', priority: '低' },
];

function makeFilter(key: string, value: string): FilterGroup {
    return { logic: 'and', conditions: [{ key, operator: 'eq', value }] };
}

const lanes: LaneDefinition[] = [
    { id: 'todo', title: '未完了', filter: makeFilter('status', '未完了'), updateRules: [], order: 1 },
    { id: 'wip', title: '進行中', filter: makeFilter('status', '進行中'), updateRules: [], order: 2 },
    { id: 'review', title: 'レビュー', filter: makeFilter('status', 'レビュー'), updateRules: [], order: 3 },
    { id: 'done', title: '完了', filter: makeFilter('status', '完了'), updateRules: [], order: 4 },
];

describe('distributeCards', () => {
    it('全レーンのエントリーが存在する', () => {
        const result = distributeCards(cards, lanes);
        expect(result.has('todo')).toBe(true);
        expect(result.has('wip')).toBe(true);
        expect(result.has('review')).toBe(true);
        expect(result.has('done')).toBe(true);
    });

    it('各カードが正しいレーンに配分される', () => {
        const result = distributeCards(cards, lanes);
        expect(result.get('todo')!.map(c => c.id)).toEqual(['c1', 'c5']);
        expect(result.get('wip')!.map(c => c.id)).toEqual(['c2']);
        expect(result.get('review')!.map(c => c.id)).toEqual(['c3']);
        expect(result.get('done')!.map(c => c.id)).toEqual(['c4']);
    });

    it('どのレーンにも一致しないカードは除外される', () => {
        const extraCard: CardData = { id: 'c6', status: '保留' };
        const result = distributeCards([...cards, extraCard], lanes);
        const allCards = [...result.values()].flat();
        expect(allCards.find(c => c.id === 'c6')).toBeUndefined();
    });

    it('globalFilterで事前フィルタされる', () => {
        const globalFilter: FilterGroup = makeFilter('priority', '高');
        const result = distributeCards(cards, lanes, globalFilter);
        expect(result.get('todo')!.map(c => c.id)).toEqual(['c1']);
        expect(result.get('wip')!).toEqual([]);
        expect(result.get('review')!.map(c => c.id)).toEqual(['c3']);
    });

    it('order順でレーン評価が行われる（最初の一致レーンに配置）', () => {
        // c1はstatus:未完了 → orderの小さいtodoレーンに入る
        // catch-allレーンをorder:0で追加した場合もc1はtodoに入る
        const catchAll: LaneDefinition = {
            id: 'all',
            title: '全て',
            filter: { logic: 'and', conditions: [] }, // 空のAND = 全てに一致
            updateRules: [],
            order: 0, // 最小order
        };

        // 空のANDグループは全てのconditionsがtrue（条件なし）→ every([]) = true
        const result = distributeCards(cards, [catchAll, ...lanes]);
        // order:0のcatch-allが先に評価されるので全カードがcatch-allに入る
        expect(result.get('all')!.length).toBe(cards.length);
        expect(result.get('todo')!).toEqual([]);
    });

    it('空のcardsでも正常動作する', () => {
        const result = distributeCards([], lanes);
        for (const lane of lanes) {
            expect(result.get(lane.id)).toEqual([]);
        }
    });

    it('空のlanesでも正常動作する', () => {
        const result = distributeCards(cards, []);
        expect(result.size).toBe(0);
    });
});

const groupCards: CardData[] = [
    { id: 'g1', status: '未完了', project: 'A' },
    { id: 'g2', status: '進行中', project: 'A' },
    { id: 'g3', status: '未完了', project: 'B' },
    { id: 'g4', status: '完了', project: 'B' },
    { id: 'g5', status: '進行中' }, // projectフィールドなし → UNGROUPED_ID
];

describe('distributeCardsByGroup', () => {
    it('グループごとにレーンマップが生成される', () => {
        const result = distributeCardsByGroup(groupCards, lanes, 'project');
        expect(result.has('A')).toBe(true);
        expect(result.has('B')).toBe(true);
        expect(result.has(UNGROUPED_ID)).toBe(true);
    });

    it('各グループのカードが正しいレーンに配分される', () => {
        const result = distributeCardsByGroup(groupCards, lanes, 'project');
        expect(result.get('A')!.get('todo')!.map(c => c.id)).toEqual(['g1']);
        expect(result.get('A')!.get('wip')!.map(c => c.id)).toEqual(['g2']);
        expect(result.get('B')!.get('todo')!.map(c => c.id)).toEqual(['g3']);
        expect(result.get('B')!.get('done')!.map(c => c.id)).toEqual(['g4']);
    });

    it('projectフィールドがないカードはUNGROUPED_IDに入る', () => {
        const result = distributeCardsByGroup(groupCards, lanes, 'project');
        expect(result.get(UNGROUPED_ID)!.get('wip')!.map(c => c.id)).toEqual(['g5']);
    });

    it('GroupDefinitionのorderでグループの順序が制御される', () => {
        const groups: GroupDefinition[] = [
            { id: 'B', label: 'グループB', order: 1 },
            { id: 'A', label: 'グループA', order: 2 },
        ];
        const result = distributeCardsByGroup(groupCards, lanes, 'project', groups);
        const keys = [...result.keys()].filter(k => k !== UNGROUPED_ID);
        expect(keys[0]).toBe('B');
        expect(keys[1]).toBe('A');
    });

    it('globalFilterが先に適用される', () => {
        const globalFilter: FilterGroup = makeFilter('status', '未完了');
        const result = distributeCardsByGroup(groupCards, lanes, 'project', undefined, globalFilter);
        // 進行中・完了カードは除外される
        expect(result.get('A')!.get('wip')!).toEqual([]);
        expect(result.has(UNGROUPED_ID)).toBe(false); // g5は進行中なので除外 → グループ自体が存在しない
    });

    it('空のcardsでも正常動作する', () => {
        const result = distributeCardsByGroup([], lanes, 'project');
        expect(result.size).toBe(0);
    });

    it('定義されたグループのみのカードがある場合、未定義のグループ値は自動追加される', () => {
        const groups: GroupDefinition[] = [
            { id: 'A', label: 'グループA', order: 1 },
        ];
        const result = distributeCardsByGroup(groupCards, lanes, 'project', groups);
        // Bは定義されていないが自動で追加される
        expect(result.has('B')).toBe(true);
    });

    it('カードが存在しないプリ定義グループは結果に含まれない', () => {
        // depth=2 用の GroupDefinition を depth=1 で使う場合、
        // depth=2 の ID（'A / sub'）に一致するカードはないため、それらは含まれない
        const groups: GroupDefinition[] = [
            { id: 'A',     label: 'グループA',     order: 1 },
            { id: 'A/sub', label: '存在しない',    order: 2 },
            { id: 'Z',     label: '完全に無関係',  order: 3 },
        ];
        const result = distributeCardsByGroup(groupCards, lanes, 'project', groups);
        expect(result.has('A')).toBe(true);
        expect(result.has('B')).toBe(true);
        expect(result.has('A/sub')).toBe(false);
        expect(result.has('Z')).toBe(false);
    });
});

describe('resolveGroupId', () => {
    it('文字列値はそのままグループIDになる', () => {
        expect(resolveGroupId('総務', 1)).toBe('総務');
        expect(resolveGroupId('総務', 2)).toBe('総務');
    });

    it('配列値は深度分だけ結合される', () => {
        const val = ['施設・環境管理', 'オフィス移転'];
        expect(resolveGroupId(val, 1)).toBe('施設・環境管理');
        expect(resolveGroupId(val, 2)).toBe('施設・環境管理 / オフィス移転');
        expect(resolveGroupId(val, 3)).toBe('施設・環境管理 / オフィス移転');
    });

    it('空配列はUNGROUPED_IDを返す', () => {
        expect(resolveGroupId([], 1)).toBe(UNGROUPED_ID);
    });

    it('undefined/nullはUNGROUPED_IDを返す', () => {
        expect(resolveGroupId(undefined, 1)).toBe(UNGROUPED_ID);
        expect(resolveGroupId(null, 1)).toBe(UNGROUPED_ID);
    });
});

describe('distributeCardsByGroup — 配列フィールドの深度別グループ化', () => {
    const sectionCards: CardData[] = [
        { id: 's1', status: '未完了', section: ['施設・環境管理', 'オフィス移転'] },
        { id: 's2', status: '進行中', section: ['施設・環境管理', '防災・安全'] },
        { id: 's3', status: '完了',   section: ['イベント・渉外', '株主総会'] },
        { id: 's4', status: '未完了', section: ['施設・環境管理', 'オフィス移転'] },
    ];

    it('sectionDepth=1 では第1階層でグループ化される', () => {
        const result = distributeCardsByGroup(sectionCards, lanes, 'section', undefined, undefined, 1);
        expect(result.has('施設・環境管理')).toBe(true);
        expect(result.has('イベント・渉外')).toBe(true);
        expect(result.size).toBe(2);
        const facilityTodo = result.get('施設・環境管理')!.get('todo')!;
        expect(facilityTodo.map(c => c.id)).toEqual(['s1', 's4']);
    });

    it('sectionDepth=2 では第2階層まで含めてグループ化される', () => {
        const result = distributeCardsByGroup(sectionCards, lanes, 'section', undefined, undefined, 2);
        expect(result.has('施設・環境管理 / オフィス移転')).toBe(true);
        expect(result.has('施設・環境管理 / 防災・安全')).toBe(true);
        expect(result.has('イベント・渉外 / 株主総会')).toBe(true);
        expect(result.size).toBe(3);
    });

    it('sectionDepth=2 のグループに正しくカードが配分される', () => {
        const result = distributeCardsByGroup(sectionCards, lanes, 'section', undefined, undefined, 2);
        const officeGroup = result.get('施設・環境管理 / オフィス移転')!;
        expect(officeGroup.get('todo')!.map(c => c.id)).toEqual(['s1', 's4']);
        expect(officeGroup.get('wip')!).toEqual([]);
        const disasterGroup = result.get('施設・環境管理 / 防災・安全')!;
        expect(disasterGroup.get('wip')!.map(c => c.id)).toEqual(['s2']);
    });

    it('GroupDefinitionのorderがセクションパスIDにも適用される', () => {
        const groups: GroupDefinition[] = [
            { id: 'イベント・渉外 / 株主総会', label: '株主総会', order: 1 },
            { id: '施設・環境管理 / オフィス移転', label: 'オフィス移転', order: 2 },
        ];
        const result = distributeCardsByGroup(sectionCards, lanes, 'section', groups, undefined, 2);
        const keys = [...result.keys()].filter(k => k !== UNGROUPED_ID);
        expect(keys[0]).toBe('イベント・渉外 / 株主総会');
        expect(keys[1]).toBe('施設・環境管理 / オフィス移転');
    });
});

describe('resolveHierarchyGroupId', () => {
    const h2: HierarchySegment[] = [
        { type: 'heading', level: 1, name: 'A' },
        { type: 'heading', level: 2, name: 'B' },
    ];
    const h2u: HierarchySegment[] = [
        { type: 'heading', level: 1, name: 'A' },
        { type: 'heading', level: 2, name: 'B' },
        { type: 'unit', name: 'U' },
    ];

    it('heading のみ・headingLevel=2 → A / B', () => {
        expect(resolveHierarchyGroupId(h2, 2, false)).toBe('A / B');
    });

    it('headingLevel=1 → A のみ', () => {
        expect(resolveHierarchyGroupId(h2, 1, false)).toBe('A');
    });

    it('showUnits=true・unit が heading 直下 → A / B / U', () => {
        expect(resolveHierarchyGroupId(h2u, 2, true)).toBe('A / B / U');
    });

    it('showUnits=false → unit は無視され A / B', () => {
        expect(resolveHierarchyGroupId(h2u, 2, false)).toBe('A / B');
    });

    it('hierarchy 未設定 → UNGROUPED_ID', () => {
        expect(resolveHierarchyGroupId(undefined, 2, false)).toBe(UNGROUPED_ID);
    });

    it('headingLevel が heading 段数を超える → 存在分のみ', () => {
        expect(resolveHierarchyGroupId(h2, 5, false)).toBe('A / B');
    });

    it('空の hierarchy → UNGROUPED_ID', () => {
        expect(resolveHierarchyGroupId([], 2, false)).toBe(UNGROUPED_ID);
    });
});

describe('distributeCardsByHierarchy', () => {
    const hierarchyCards: CardData[] = [
        {
            id: 'h1',
            status: '未完了',
            hierarchy: [
                { type: 'heading', level: 1, name: 'A' },
                { type: 'heading', level: 2, name: 'X' },
            ],
        },
        {
            id: 'h2',
            status: '進行中',
            hierarchy: [
                { type: 'heading', level: 1, name: 'B' },
                { type: 'heading', level: 2, name: 'Y' },
            ],
        },
    ];

    it('2 カードが別グループに分かれる', () => {
        const { groupCardMap } = distributeCardsByHierarchy(hierarchyCards, lanes, 2, false);
        expect(groupCardMap.has('A / X')).toBe(true);
        expect(groupCardMap.has('B / Y')).toBe(true);
        expect(groupCardMap.get('A / X')!.get('todo')!.map(c => c.id)).toEqual(['h1']);
        expect(groupCardMap.get('B / Y')!.get('wip')!.map(c => c.id)).toEqual(['h2']);
    });

    it('segmentKindById に heading 種別が記録される', () => {
        const { segmentKindById } = distributeCardsByHierarchy(hierarchyCards, lanes, 2, false);
        expect(segmentKindById.get('A / X')).toBe('heading');
        expect(segmentKindById.get('B / Y')).toBe('heading');
    });

    it('showUnits=true のとき unit グループが unit 種別になる', () => {
        const unitCards: CardData[] = [
            {
                id: 'u1',
                status: '未完了',
                hierarchy: [
                    { type: 'heading', level: 1, name: 'A' },
                    { type: 'heading', level: 2, name: 'X' },
                    { type: 'unit', name: 'U' },
                ],
            },
        ];
        const { groupCardMap, segmentKindById } = distributeCardsByHierarchy(unitCards, lanes, 2, true);
        expect(groupCardMap.has('A / X / U')).toBe(true);
        expect(segmentKindById.get('A / X / U')).toBe('unit');
    });

    it('hierarchy なしのカードは UNGROUPED_ID に入る', () => {
        const noHierarchy: CardData[] = [{ id: 'n1', status: '未完了' }];
        const { groupCardMap } = distributeCardsByHierarchy(noHierarchy, lanes, 2, false);
        expect(groupCardMap.has(UNGROUPED_ID)).toBe(true);
    });
});

describe('buildGroupTree', () => {
    // 深度2のグループマップ（直接カードなし）
    const depthTwoMap = new Map([
        ['施設・環境管理 / オフィス移転', new Map()],
        ['施設・環境管理 / 防災・安全',   new Map()],
        ['イベント・渉外 / 株主総会',     new Map()],
    ]);

    it('深度2のグループを正しくツリー化する', () => {
        const tree = buildGroupTree(depthTwoMap);
        expect(tree.length).toBe(2); // 施設・環境管理, イベント・渉外
        const facility = tree.find(n => n.id === '施設・環境管理')!;
        expect(facility).toBeDefined();
        expect(facility.hasCards).toBe(false); // 仮想親
        expect(facility.children.map(c => c.id)).toContain('施設・環境管理 / オフィス移転');
        expect(facility.children.map(c => c.id)).toContain('施設・環境管理 / 防災・安全');
        const event = tree.find(n => n.id === 'イベント・渉外')!;
        expect(event.children.length).toBe(1);
        expect(event.children[0].id).toBe('イベント・渉外 / 株主総会');
        expect(event.children[0].hasCards).toBe(true);
    });

    it('深度1と深度2の混在を正しくツリー化する', () => {
        const mixedMap = new Map([
            ['施設・環境管理',             new Map()],
            ['施設・環境管理 / オフィス移転', new Map()],
            ['イベント・渉外 / 株主総会',   new Map()],
        ]);
        const tree = buildGroupTree(mixedMap);
        const facility = tree.find(n => n.id === '施設・環境管理')!;
        expect(facility.hasCards).toBe(true);  // 直接カードあり
        expect(facility.children.length).toBe(1);
        expect(facility.children[0].id).toBe('施設・環境管理 / オフィス移転');
    });

    it('GroupDefinition の order が仮想親の兄弟順序に反映される', () => {
        const groups = [
            { id: 'イベント・渉外 / 株主総会',     label: '株主総会', order: 1 },
            { id: '施設・環境管理 / オフィス移転', label: 'オフィス移転', order: 2 },
        ];
        const tree = buildGroupTree(depthTwoMap, groups);
        // イベント・渉外（最小子order=1）が 施設・環境管理（最小子order=2）より前
        expect(tree[0].id).toBe('イベント・渉外');
        expect(tree[1].id).toBe('施設・環境管理');
    });

    it('葉ノードには children が空配列で返る', () => {
        const tree = buildGroupTree(depthTwoMap);
        const leaf = tree[0].children[0];
        expect(leaf.children).toEqual([]);
    });
});
