import type { StageEnemySpawn } from '../types/index.js';

export interface TowerFloorDef {
  floor: number;
  title: string;
  isBossFloor: boolean;
  recommendedLevel: number;
  enemies: StageEnemySpawn[];
  rewardGold: number;
  rewardExp: number;
  /** 每逢 5 层首通发放的稀缺里程碑奖励（洗髓丹 / 武学残页 / 稀有装备） */
  milestoneItems?: Array<{ itemId: string; quantity: number }>;
}

const NORMAL_POOLS: string[][] = [
  ['mountain_thug', 'yellow_turban_scout', 'heifeng_guard'],
  ['wei_xunyou', 'shu_guanping', 'qingnang_acolyte'],
  ['wu_lubo', 'qun_jushu', 'unit_gaoshun'],
  ['unit_gaoshun', 'wei_xunyou', 'wu_lubo', 'qun_jushu'],
];

const BOSS_CYCLE = [
  { bossId: 'boss_heifeng_lord', guards: ['heifeng_guard', 'yellow_turban_scout'], name: '黑风魔影' },
  { bossId: 'boss_jiling', guards: ['unit_gaoshun', 'wu_lubo'], name: '淮南猛将' },
  { bossId: 'boss_lvbu_shadow', guards: ['unit_gaoshun', 'qun_jushu'], name: '虎牢战神' },
  { bossId: 'boss_xuchang_envoy', guards: ['wei_xunyou', 'wu_lubo'], name: '许都奇门' },
];

/** 动态生成「过关斩将 · 爬塔」第 N 层配置（基于通用战斗模式 mode: 'tower'，无尽扩展） */
export function getTowerFloorDef(floor: number): TowerFloorDef {
  const safeFloor = Math.max(1, Math.floor(floor));
  const isBossFloor = safeFloor % 5 === 0;
  const enemyLevel = Math.max(2, Math.round(1 + safeFloor * 0.9));

  let enemies: StageEnemySpawn[];
  let title: string;

  if (isBossFloor) {
    const bossIdx = Math.floor(safeFloor / 5 - 1) % BOSS_CYCLE.length;
    const picked = BOSS_CYCLE[bossIdx];
    title = `第 ${safeFloor} 层 · ${picked.name}守关`;
    enemies = [
      { templateId: picked.guards[0], level: Math.max(2, enemyLevel - 1) },
      { templateId: picked.bossId, level: enemyLevel },
      { templateId: picked.guards[1], level: Math.max(2, enemyLevel - 1) },
    ];
  } else {
    const pool = NORMAL_POOLS[(safeFloor - 1) % NORMAL_POOLS.length];
    const count = safeFloor <= 2 ? 2 : safeFloor <= 6 ? 3 : 4;
    title = `第 ${safeFloor} 层 · 群雄演武`;
    enemies = Array.from({ length: count }, (_, i) => ({
      templateId: pool[i % pool.length],
      level: enemyLevel,
    }));
  }

  const rewardGold = 70 + safeFloor * 38 + (isBossFloor ? 160 : 0);
  const rewardExp = 60 + safeFloor * 32 + (isBossFloor ? 120 : 0);

  let milestoneItems: Array<{ itemId: string; quantity: number }> | undefined;
  if (isBossFloor) {
    const tier = Math.floor(safeFloor / 5);
    milestoneItems = [
      { itemId: 'xi_sui_dan', quantity: Math.min(6, 2 + tier) },
      { itemId: 'wu_xue_can_ye', quantity: Math.min(8, 2 + tier) },
    ];
    if (safeFloor === 5) {
      milestoneItems.push({ itemId: 'boots_cloud_rider', quantity: 1 });
    } else if (safeFloor === 10) {
      milestoneItems.push({ itemId: 'bracer_warlord', quantity: 1 });
    } else if (safeFloor >= 15) {
      milestoneItems.push({ itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 });
    }
  }

  return {
    floor: safeFloor,
    title,
    isBossFloor,
    recommendedLevel: enemyLevel,
    enemies,
    rewardGold,
    rewardExp,
    milestoneItems,
  };
}
