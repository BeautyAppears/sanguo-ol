import type { BaseStats, QualityTier } from '../types/index.js';
import type { BondStatPct } from './bonds.js';

export const MAX_SLOT_ENHANCE_LEVEL = 10;
/** 每强化 +1 级，该槽位当前装备的基础属性提升 +12%（+10 即 +120%！） */
export const ENHANCE_PCT_PER_LEVEL = 0.12;
/** 槽位强化达到此等级时，若尚无词条则免费觉醒首条精炼词条 */
export const AFFIX_UNLOCK_ENHANCE_LEVEL = 3;

export const GACHA_UNLOCK_LEVEL = 5;
export const GACHA_SINGLE_COST = 80;
export const GACHA_TEN_COST = 720;
export const GACHA_GOLD_PITY_THRESHOLD = 30;
export const MAX_BATTLE_REVIVES = 2;

export function getBattleReviveYuanbaoCost(reviveCountSoFar: number): number {
  return reviveCountSoFar <= 0 ? 30 : 60;
}

export type EquipAffixRarity = 'rare' | 'epic' | 'legendary';

export interface EquipAffixDef {
  id: string;
  name: string;
  rarity: EquipAffixRarity;
  summary: string;
  flatBonus?: Partial<BaseStats>;
  pctBonus?: BondStatPct;
}

/** 五槽装备精炼词条库（蓝 / 紫 / 金三档，换更强装备时自动免费继承！） */
export const EQUIP_AFFIXES: Record<string, EquipAffixDef> = {
  affix_swift: {
    id: 'affix_swift',
    name: '疾风',
    rarity: 'rare',
    summary: '速度 +5',
    flatBonus: { spd: 5 },
  },
  affix_edge: {
    id: 'affix_edge',
    name: '利刃',
    rarity: 'rare',
    summary: '攻击 +14',
    flatBonus: { atk: 14 },
  },
  affix_guard: {
    id: 'affix_guard',
    name: '铁壁',
    rarity: 'rare',
    summary: '防御 +12',
    flatBonus: { def: 12 },
  },
  affix_vital: {
    id: 'affix_vital',
    name: '长生',
    rarity: 'rare',
    summary: '生命 +110',
    flatBonus: { maxHp: 110 },
  },
  affix_spirit: {
    id: 'affix_spirit',
    name: '聚灵',
    rarity: 'epic',
    summary: '真气 +40 · 速度 +4',
    flatBonus: { maxMp: 40, spd: 4 },
  },
  affix_warlord: {
    id: 'affix_warlord',
    name: '破军',
    rarity: 'epic',
    summary: '攻击 +7% · 生命 +5%',
    pctBonus: { atk: 0.07, maxHp: 0.05 },
  },
  affix_bastion: {
    id: 'affix_bastion',
    name: '磐石',
    rarity: 'epic',
    summary: '防御 +9% · 生命 +7%',
    pctBonus: { def: 0.09, maxHp: 0.07 },
  },
  affix_celestial: {
    id: 'affix_celestial',
    name: '天罡无双',
    rarity: 'legendary',
    summary: '全属性 +6% · 速度 +6',
    flatBonus: { spd: 6 },
    pctBonus: { maxHp: 0.06, maxMp: 0.06, atk: 0.06, def: 0.06 },
  },
};

const RARE_AFFIX_IDS = ['affix_swift', 'affix_edge', 'affix_guard', 'affix_vital'];
const EPIC_AFFIX_IDS = ['affix_spirit', 'affix_warlord', 'affix_bastion'];
const LEGENDARY_AFFIX_IDS = ['affix_celestial'];

export function getEquipAffixDef(affixId?: string | null): EquipAffixDef | null {
  if (!affixId) return null;
  return EQUIP_AFFIXES[affixId] ?? null;
}

/** 计算槽位从 currentLevel 强化到下一级的铜钱与玄铁精石消耗（前 3 级只耗铜钱无门槛体验） */
export function getSlotEnhanceCost(currentLevel: number): { gold: number; stones: number } {
  const nextLv = Math.min(MAX_SLOT_ENHANCE_LEVEL, Math.max(1, currentLevel + 1));
  return {
    gold: 60 + nextLv * 55,
    stones: nextLv <= 3 ? 0 : nextLv - 2,
  };
}

/** 随机洗出一条精炼词条（55% 蓝 / 33% 紫 / 12% 金色天罡无双） */
export function rollEquipAffix(rng: () => number = Math.random): string {
  const r = rng();
  const pick = (pool: string[]) => pool[Math.floor(rng() * pool.length) % pool.length];
  if (r < 0.55) return pick(RARE_AFFIX_IDS);
  if (r < 0.88) return pick(EPIC_AFFIX_IDS);
  return pick(LEGENDARY_AFFIX_IDS);
}

export interface GachaRewardItem {
  kind: 'unit' | 'item' | 'gold';
  rarity: QualityTier;
  label: string;
  subLabel: string;
  itemId?: string;
  quantity?: number;
  gold?: number;
  templateId?: string;
  innateTraitId?: string;
}

export const GACHA_LEGENDARY_UNITS = ['unit_zhaoyun', 'unit_wolong', 'unit_zhouyu', 'unit_gaoshun'];
export const GACHA_EPIC_UNITS = ['wei_xunyou', 'shu_guanping', 'wu_lubo', 'qun_jushu'];

export const GACHA_LEGENDARY_ITEMS = [
  { itemId: 'weapon_qinggang_sword', quantity: 1 },
  { itemId: 'helmet_jiutian_diadem', quantity: 1 },
  { itemId: 'armor_xuannv_robe', quantity: 1 },
  { itemId: 'bracer_dragon_cloud', quantity: 1 },
  { itemId: 'boots_lingbo_celestial', quantity: 1 },
  { itemId: 'xi_sui_dan', quantity: 5 },
  { itemId: 'tai_yi_qun_xian', quantity: 3 },
];

export const GACHA_EPIC_ITEMS = [
  { itemId: 'weapon_fangtian_halberd', quantity: 1 },
  { itemId: 'helmet_wolong_crown', quantity: 1 },
  { itemId: 'armor_hulao_heavy', quantity: 1 },
  { itemId: 'bracer_warlord', quantity: 1 },
  { itemId: 'boots_chitu_war', quantity: 1 },
  { itemId: 'book_huo_shao', quantity: 1 },
  { itemId: 'book_hua_di', quantity: 1 },
  { itemId: 'book_chen_mo', quantity: 1 },
  { itemId: 'book_hui_chun', quantity: 1 },
  { itemId: 'xi_sui_dan', quantity: 2 },
  { itemId: 'xuan_tie_shi', quantity: 8 },
];

export const GACHA_RARE_DROPS = [
  { itemId: 'wu_xue_can_ye', quantity: 4 },
  { itemId: 'xuan_tie_shi', quantity: 4 },
  { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
  { itemId: 'qing_xin_dan', quantity: 3 },
  { itemId: 'da_huan_dan', quantity: 3 },
  { itemId: 'yu_lu_hui_chun', quantity: 2 },
  { itemId: 'huan_hun_san', quantity: 2 },
];
