import { ITEMS } from './items.js';
import type { RegionId, WanderingMerchantOffer, WanderingMerchantState } from '../types/index.js';

export interface RegionShopStock {
  /** 城池道具商 / 药铺杂货货单 */
  generalItemIds: string[];
  /** 城池武器/兵甲商货单（按城池进度逐级提升装备品质） */
  armoryItemIds: string[];
}

/** 各城池常驻官方商铺货单（与玩家自由交易集市完全独立） */
export const REGION_SHOPS: Record<RegionId, RegionShopStock> = {
  heifeng: {
    generalItemIds: [
      'jin_chuang_yao',
      'qing_xin_dan',
      'da_huan_dan',
      'huan_hun_san',
      'chu_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_bronze_blade',
      'weapon_feather_fan',
      'helmet_cloth_cap',
      'armor_iron_vest',
      'bracer_copper_guard',
      'boots_swift_cloth',
    ],
  },
  xiaopei: {
    generalItemIds: [
      'jin_chuang_yao',
      'qing_xin_dan',
      'da_huan_dan',
      'huan_hun_san',
      'chu_ji_zhao_xiang_fu',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_silver_spear',
      'helmet_crimson_helm',
      'helmet_purple_crown',
      'armor_jiangdong_robe',
      'bracer_dragon_iron',
      'bracer_pojun_gold',
      'boots_wind_leather',
      'boots_cloud_rider',
    ],
  },
  hulao: {
    // 洗髓丹从常驻商铺下架，回归稀缺硬通货（主要靠 BOSS / 支线 / 爬塔 / 随机游商产出）
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_silver_spear',
      'weapon_fangtian_halberd',
      'helmet_purple_crown',
      'helmet_wolong_crown',
      'armor_jiangdong_robe',
      'armor_hulao_heavy',
      'bracer_pojun_gold',
      'bracer_warlord',
      'boots_cloud_rider',
      'boots_chitu_war',
    ],
  },
  xuchang: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_fangtian_halberd',
      'helmet_wolong_crown',
      'armor_hulao_heavy',
      'bracer_warlord',
      'boots_chitu_war',
    ],
  },
  guandu: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'jiu_zhuan_jin_dan',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_fangtian_halberd',
      'helmet_wolong_crown',
      'armor_hulao_heavy',
      'bracer_warlord',
      'boots_chitu_war',
    ],
  },
  chibi: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'jiu_zhuan_jin_dan',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_qinggang_sword',
      'helmet_wolong_crown',
      'armor_hulao_heavy',
      'bracer_warlord',
      'boots_chitu_war',
    ],
  },
  jingxiang: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'jiu_zhuan_jin_dan',
      'tai_yi_qun_xian',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_qinggang_sword',
      'helmet_wolong_crown',
      'armor_xuannv_robe',
      'bracer_dragon_cloud',
      'boots_chitu_war',
    ],
  },
  wuzhang: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'jiu_zhuan_jin_dan',
      'tai_yi_qun_xian',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_qinggang_sword',
      'helmet_jiutian_diadem',
      'armor_xuannv_robe',
      'bracer_dragon_cloud',
      'boots_lingbo_celestial',
    ],
  },
  jiutian: {
    generalItemIds: [
      'qing_xin_dan',
      'da_huan_dan',
      'yu_lu_hui_chun',
      'jiu_zhuan_jin_dan',
      'tai_yi_qun_xian',
      'huan_hun_san',
      'zhong_ji_zhao_xiang_fu',
      'wu_xue_can_ye',
      'xuan_tie_shi',
    ],
    armoryItemIds: [
      'weapon_qinggang_sword',
      'helmet_jiutian_diadem',
      'armor_xuannv_robe',
      'bracer_dragon_cloud',
      'boots_lingbo_celestial',
    ],
  },
};

interface MerchantBlueprint {
  id: string;
  name: string;
  title: string;
  greeting: string;
  /** 按城池阶段精选的打折秘宝池 */
  offerPool: Array<{
    itemId: string;
    discount: number;
    stock: number;
    minRegionOrder?: number;
  }>;
}

const REGION_ORDER: Record<RegionId, number> = {
  heifeng: 1,
  xiaopei: 2,
  hulao: 3,
  xuchang: 4,
  guandu: 5,
  chibi: 6,
  jingxiang: 7,
  wuzhang: 8,
  jiutian: 9,
};

const WANDERING_BLUEPRINTS: MerchantBlueprint[] = [
  {
    id: 'danxia_taoist',
    name: '丹霞道人',
    title: '云游灵丹奇商',
    greeting: '有缘相逢！老道炉中刚出几枚特惠洗髓丹与武学残页，过这村可没这店！',
    offerPool: [
      { itemId: 'xi_sui_dan', discount: 0.7, stock: 3 },
      { itemId: 'wu_xue_can_ye', discount: 0.72, stock: 4 },
      { itemId: 'zhong_ji_zhao_xiang_fu', discount: 0.75, stock: 2 },
      { itemId: 'da_huan_dan', discount: 0.7, stock: 4 },
      { itemId: 'yu_lu_hui_chun', discount: 0.75, stock: 3, minRegionOrder: 3 },
      { itemId: 'tai_yi_qun_xian', discount: 0.78, stock: 2, minRegionOrder: 7 },
    ],
  },
  {
    id: 'master_smith',
    name: '欧冶传人·隐世铸剑师',
    title: '游历神兵奇商',
    greeting: '行走九州寻觅识货侠士！这几件随身锻造的精良兵甲今日限时特惠割爱！',
    offerPool: [
      { itemId: 'weapon_silver_spear', discount: 0.75, stock: 1 },
      { itemId: 'boots_cloud_rider', discount: 0.75, stock: 1 },
      { itemId: 'bracer_pojun_gold', discount: 0.75, stock: 1 },
      { itemId: 'weapon_fangtian_halberd', discount: 0.78, stock: 1, minRegionOrder: 3 },
      { itemId: 'armor_hulao_heavy', discount: 0.78, stock: 1, minRegionOrder: 3 },
      { itemId: 'weapon_qinggang_sword', discount: 0.82, stock: 1, minRegionOrder: 5 },
      { itemId: 'bracer_dragon_cloud', discount: 0.82, stock: 1, minRegionOrder: 6 },
      { itemId: 'helmet_jiutian_diadem', discount: 0.82, stock: 1, minRegionOrder: 8 },
    ],
  },
  {
    id: 'western_merchant',
    name: '西域胡商·波斯货郎',
    title: '秘卷珍宝行商',
    greeting: '远道而来！中原罕见的绝学孤本与灵丹统统特惠清仓，少侠快来扫货！',
    offerPool: [
      { itemId: 'book_she_ming', discount: 0.75, stock: 1 },
      { itemId: 'book_huo_shao', discount: 0.75, stock: 1 },
      { itemId: 'book_hua_di', discount: 0.78, stock: 1 },
      { itemId: 'xi_sui_dan', discount: 0.74, stock: 2 },
      { itemId: 'wu_xue_can_ye', discount: 0.75, stock: 3 },
    ],
  },
];

/** 根据已解锁城池列表随机生成一名限时停留的云游奇遇商人 */
export function rollWanderingMerchant(
  unlockedRegions: RegionId[],
  rng: () => number,
): WanderingMerchantState {
  const safeRegions: RegionId[] = unlockedRegions.length > 0 ? unlockedRegions : ['heifeng'];
  const regionId = safeRegions[Math.floor(rng() * safeRegions.length)] ?? 'heifeng';
  const maxOrder = Math.max(...safeRegions.map((r) => REGION_ORDER[r] ?? 1));
  const bp = WANDERING_BLUEPRINTS[Math.floor(rng() * WANDERING_BLUEPRINTS.length)] ?? WANDERING_BLUEPRINTS[0];

  const eligible = [...bp.offerPool.filter((o) => (o.minRegionOrder ?? 1) <= maxOrder)];
  // 使用 Fisher-Yates 随机洗牌，确保高阶装备与残页等靠后条目均可真实刷出
  for (let i = eligible.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [eligible[i], eligible[j]] = [eligible[j], eligible[i]];
  }
  const picked = eligible.slice(0, 4);

  const offers: WanderingMerchantOffer[] = picked.map((entry, idx) => {
    const basePrice = ITEMS[entry.itemId]?.price ?? 100;
    const unitPrice = Math.max(10, Math.round(basePrice * entry.discount));
    return {
      offerId: `wm_${bp.id}_${idx}_${entry.itemId}`,
      itemId: entry.itemId,
      unitPrice,
      originalUnitPrice: basePrice,
      stock: entry.stock,
    };
  });

  return {
    id: `${bp.id}_${Date.now()}`,
    name: bp.name,
    title: bp.title,
    greeting: bp.greeting,
    regionId,
    remainingBattles: 3,
    offers,
  };
}

/** 装备/物品回收单价（向城池商铺出售淘汰装备固定按 50% 参考价折现） */
export function getSellUnitPrice(itemId: string): number {
  const base = ITEMS[itemId]?.price ?? 20;
  return Math.max(5, Math.floor(base * 0.5));
}
