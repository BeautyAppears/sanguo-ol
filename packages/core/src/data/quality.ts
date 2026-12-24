import type { QualityTier } from '../types/index.js';

export interface QualityMeta {
  id: QualityTier;
  name: string;
  /** 全局基础与成长属性倍率 */
  statMultiplier: number;
  /** 下一档品质（神品为 null） */
  next: QualityTier | null;
  /** 升至下一档每次消耗的洗髓丹数量（越往上越稀缺厚重） */
  pillCost: number;
  /** 升至下一档的基础成功率（0~1） */
  successRate: number;
  /** 洗髓失败时积累的保底灵气值（满 100 下次必成；失败绝不掉品质） */
  luckGainOnFail: number;
  /** 品质突破的专属里程碑能力说明 */
  milestonePerk?: string;
}

export const QUALITY_ORDER: QualityTier[] = ['common', 'fine', 'rare', 'epic', 'legendary'];

export const QUALITY_CONFIG: Record<QualityTier, QualityMeta> = {
  common: {
    id: 'common',
    name: '凡品',
    statMultiplier: 1.0,
    next: 'fine',
    pillCost: 2,
    successRate: 0.7,
    luckGainOnFail: 34,
  },
  fine: {
    id: 'fine',
    name: '良品',
    statMultiplier: 1.12,
    next: 'rare',
    pillCost: 4,
    successRate: 0.4,
    luckGainOnFail: 25,
  },
  rare: {
    id: 'rare',
    name: '名将',
    statMultiplier: 1.26,
    next: 'epic',
    pillCost: 8,
    successRate: 0.22,
    luckGainOnFail: 17,
    milestonePerk: '突破至【无双】将觉醒角色专属被动天赋！',
  },
  epic: {
    id: 'epic',
    name: '无双',
    statMultiplier: 1.42,
    next: 'legendary',
    pillCost: 15,
    successRate: 0.1,
    luckGainOnFail: 10,
    milestonePerk: '已觉醒无双被动；突破【神品】解锁第 4 主动绝技槽！',
  },
  legendary: {
    id: 'legendary',
    name: '神品',
    statMultiplier: 1.62,
    next: null,
    pillCost: 0,
    successRate: 0,
    luckGainOnFail: 0,
    milestonePerk: '已觉醒无双被动，且解锁 4 主动绝技槽位！',
  },
};

export function getQualityMeta(tier: QualityTier | undefined): QualityMeta {
  return QUALITY_CONFIG[tier ?? 'common'] ?? QUALITY_CONFIG.common;
}
