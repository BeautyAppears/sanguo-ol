import type { QualityTier } from '../types/index.js';

export interface QualityMeta {
  id: QualityTier;
  name: string;
  /** 全局基础与成长属性倍率 */
  statMultiplier: number;
  /** 下一档品质（神品为 null） */
  next: QualityTier | null;
  /** 升至下一档每次消耗的洗髓丹数量 */
  pillCost: number;
  /** 升至下一档的基础成功率（0~1） */
  successRate: number;
  /** 洗髓失败时积累的保底灵气值（满 100 下次必成） */
  luckGainOnFail: number;
}

export const QUALITY_ORDER: QualityTier[] = ['common', 'fine', 'rare', 'epic', 'legendary'];

export const QUALITY_CONFIG: Record<QualityTier, QualityMeta> = {
  common: {
    id: 'common',
    name: '凡品',
    statMultiplier: 1.0,
    next: 'fine',
    pillCost: 1,
    successRate: 0.8,
    luckGainOnFail: 35,
  },
  fine: {
    id: 'fine',
    name: '良品',
    statMultiplier: 1.12,
    next: 'rare',
    pillCost: 2,
    successRate: 0.55,
    luckGainOnFail: 35,
  },
  rare: {
    id: 'rare',
    name: '名将',
    statMultiplier: 1.26,
    next: 'epic',
    pillCost: 3,
    successRate: 0.35,
    luckGainOnFail: 30,
  },
  epic: {
    id: 'epic',
    name: '无双',
    statMultiplier: 1.42,
    next: 'legendary',
    pillCost: 5,
    successRate: 0.2,
    luckGainOnFail: 25,
  },
  legendary: {
    id: 'legendary',
    name: '神品',
    statMultiplier: 1.62,
    next: null,
    pillCost: 0,
    successRate: 0,
    luckGainOnFail: 0,
  },
};

export function getQualityMeta(tier: QualityTier | undefined): QualityMeta {
  return QUALITY_CONFIG[tier ?? 'common'] ?? QUALITY_CONFIG.common;
}
