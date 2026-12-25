import type { HeroClassId, PassiveTalentDef, QualityTier } from '../types/index.js';

/**
 * 角色晋升至【无双(紫)】品质时自动觉醒的专属被动天赋：
 * 强化阵营与职业定位差异，同时避免塞入过多主动大招导致数值与策略失衡。
 */
export const PASSIVE_TALENTS: Record<string, PassiveTalentDef> = {
  po_fu_chen_zhou: {
    id: 'po_fu_chen_zhou',
    name: '破釜沉舟',
    unlockQuality: 'epic',
    description: '【无双天赋】施放「舍命一击」自身扣血比例额外 -4%，且生命低于 50% 时受击减伤 15%。',
    sacrificeSelfCostReduce: 0.04,
    lowHpDamageReduce: 0.15,
  },
  dong_ruo_guan_huo: {
    id: 'dong_ruo_guan_huo',
    name: '洞若观火',
    unlockQuality: 'epic',
    description: '【无双天赋】成功打断 BOSS 蓄力大招时回复我方全体 10 点真气，法术伤害额外 +8%。',
    interruptTeamMpRestore: 10,
    magicDamageBonus: 0.08,
  },
  miao_shou_hui_chun: {
    id: 'miao_shou_hui_chun',
    name: '妙手回春',
    unlockQuality: 'epic',
    description: '【无双天赋】治疗溢出的生命值按 50% 自动转化为目标的 2 回合【护盾】。',
    overhealShieldRatio: 0.5,
  },
  an_ying_qing_shen: {
    id: 'an_ying_qing_shen',
    name: '暗影轻身',
    unlockQuality: 'epic',
    description: '【无双天赋】自身速度额外 +8%，普通攻击有 25% 概率追加一次 65% 威力的迅捷追击！',
    speedBonusPercent: 0.08,
    basicFollowUpChance: 0.25,
  },
  xian_zhen_si_zhi: {
    id: 'xian_zhen_si_zhi',
    name: '陷阵死志',
    unlockQuality: 'epic',
    description: '【无双天赋】自身防御 +10%，在场时为我方全体减免 10% 敌方全体范围伤害！',
    defBonusPercent: 0.1,
    teamAoeDamageReduce: 0.1,
  },
  gui_dao_jie_shi: {
    id: 'gui_dao_jie_shi',
    name: '诡道借势',
    unlockQuality: 'epic',
    description: '【无双天赋】对处于任意控制或灼烧/破防状态的敌方造成伤害额外 +14%。',
    debuffedTargetDamageBonus: 0.14,
  },
};

export function getUnitPassiveTalent(
  templateId: string,
  heroClassId?: HeroClassId,
): PassiveTalentDef {
  if (heroClassId === 'warrior' || templateId === 'shu_guanping' || templateId === 'unit_zhaoyun') {
    return PASSIVE_TALENTS.po_fu_chen_zhou;
  }
  if (
    heroClassId === 'strategist' ||
    templateId === 'wei_xunyou' ||
    templateId === 'wu_lubo' ||
    templateId === 'unit_zhouyu' ||
    templateId === 'unit_wolong'
  ) {
    return PASSIVE_TALENTS.dong_ruo_guan_huo;
  }
  if (heroClassId === 'healer' || templateId === 'qingnang_acolyte') {
    return PASSIVE_TALENTS.miao_shou_hui_chun;
  }
  if (
    heroClassId === 'ranger' ||
    templateId === 'bandit_alpha' ||
    templateId === 'bandit_beta'
  ) {
    return PASSIVE_TALENTS.an_ying_qing_shen;
  }
  if (templateId === 'unit_gaoshun' || templateId === 'heifeng_guard') {
    return PASSIVE_TALENTS.xian_zhen_si_zhi;
  }
  return PASSIVE_TALENTS.gui_dao_jie_shi;
}

export function isPassiveTalentUnlocked(quality: QualityTier | undefined): boolean {
  return quality === 'epic' || quality === 'legendary';
}
