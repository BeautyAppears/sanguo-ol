import type { BondStatPct } from './bonds.js';

export type InnateTraitRarity = 'rare' | 'epic' | 'legendary';

export interface InnateTraitDef {
  id: string;
  name: string;
  rarity: InnateTraitRarity;
  summary: string;
  /** 永久属性百分比加成 */
  statPct: BondStatPct;
  /** 每回合行动开始时额外恢复真气 */
  mpRegenPerTurn?: number;
}

const RARITY_RANK: Record<InnateTraitRarity, number> = {
  rare: 1,
  epic: 2,
  legendary: 3,
};

/** 野外招降可随机觉醒的 10 种先天特性（珍品 / 奇才 / 天命奇才三档） */
export const INNATE_TRAITS: Record<string, InnateTraitDef> = {
  swift_foot: {
    id: 'swift_foot',
    name: '天生神速',
    rarity: 'rare',
    summary: '速度 +8%',
    statPct: { spd: 0.08 },
  },
  iron_bones: {
    id: 'iron_bones',
    name: '铜皮铁骨',
    rarity: 'rare',
    summary: '防御 +10%、生命 +5%',
    statPct: { def: 0.1, maxHp: 0.05 },
  },
  keen_blade: {
    id: 'keen_blade',
    name: '锋芒毕露',
    rarity: 'rare',
    summary: '攻击 +9%',
    statPct: { atk: 0.09 },
  },
  spirit_well: {
    id: 'spirit_well',
    name: '灵泉充沛',
    rarity: 'rare',
    summary: '真气 +15%',
    statPct: { maxMp: 0.15 },
  },
  vital_blood: {
    id: 'vital_blood',
    name: '虎背熊腰',
    rarity: 'rare',
    summary: '生命 +12%',
    statPct: { maxHp: 0.12 },
  },
  qi_flow: {
    id: 'qi_flow',
    name: '生生不息',
    rarity: 'epic',
    summary: '速度 +4% · 每回合回气 +6',
    statPct: { spd: 0.04 },
    mpRegenPerTurn: 6,
  },
  fierce_strike: {
    id: 'fierce_strike',
    name: '杀气腾腾',
    rarity: 'epic',
    summary: '攻击 +8%、防御 +6%、生命 +6%',
    statPct: { atk: 0.08, def: 0.06, maxHp: 0.06 },
  },
  calm_mind: {
    id: 'calm_mind',
    name: '古井无波',
    rarity: 'epic',
    summary: '真气 +14%、防御 +10%、速度 +4%',
    statPct: { maxMp: 0.14, def: 0.1, spd: 0.04 },
  },
  destiny_prodigy: {
    id: 'destiny_prodigy',
    name: '天命奇才',
    rarity: 'legendary',
    summary: '生/气/攻/防 +10% · 速度 +7%',
    statPct: { maxHp: 0.1, maxMp: 0.1, atk: 0.1, def: 0.1, spd: 0.07 },
  },
  peerless_warlord: {
    id: 'peerless_warlord',
    name: '百战无双',
    rarity: 'legendary',
    summary: '攻击 +13%、生命 +10%、速 +6% · 每回合回气 +5',
    statPct: { atk: 0.13, maxHp: 0.1, spd: 0.06 },
    mpRegenPerTurn: 5,
  },
};

const RARE_TRAIT_IDS = ['swift_foot', 'iron_bones', 'keen_blade', 'spirit_well', 'vital_blood'];
const EPIC_TRAIT_IDS = ['qi_flow', 'fierce_strike', 'calm_mind'];
const LEGENDARY_TRAIT_IDS = ['destiny_prodigy', 'peerless_warlord'];

export function getInnateTraitDef(traitId?: string | null): InnateTraitDef | null {
  if (!traitId) return null;
  return INNATE_TRAITS[traitId] ?? null;
}

export function getInnateTraitRarityRank(traitId?: string | null): number {
  const def = getInnateTraitDef(traitId);
  return def ? RARITY_RANK[def.rarity] : 0;
}

/**
 * 野外招降随机觉醒先天特性：
 * - 15% 无特性（普通胚子，凸显开盲盒惊喜对比）
 * - 46% 珍品（蓝/绿）
 * - 27% 奇才（紫）
 * - 12% 天命奇才（金，极品胚子！）
 */
export function rollInnateTrait(rng: () => number = Math.random): string | undefined {
  const roll = rng();
  if (roll < 0.15) return undefined;
  const pick = (pool: string[]) => pool[Math.floor(rng() * pool.length) % pool.length];
  if (roll < 0.61) return pick(RARE_TRAIT_IDS);
  if (roll < 0.88) return pick(EPIC_TRAIT_IDS);
  return pick(LEGENDARY_TRAIT_IDS);
}
