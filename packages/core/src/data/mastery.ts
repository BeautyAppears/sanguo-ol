import { getSkillDef } from './skills.js';
import type { SkillDef, SkillMasteryTier } from '../types/index.js';

export interface SkillMasteryMeta {
  tier: SkillMasteryTier;
  name: string;
  /** 技能伤害/治疗倍率增幅 */
  powerMul: number;
  /** 附加状态基础命中率加成 */
  effectChanceBonus: number;
  /** 真气消耗折扣（0~0.2） */
  mpDiscount: number;
  /** 突破至下一境界所需熟练度（化境为 0） */
  nextProficiency: number;
  /** 突破所需铜钱 */
  breakthroughGold: number;
  /** 突破所需【武学残页】数量 */
  breakthroughPages: number;
  /** 境界亮点简介 */
  summary: string;
}

export const SKILL_MASTERY_TIERS: SkillMasteryTier[] = [1, 2, 3, 4];

export const SKILL_MASTERY_CONFIG: Record<SkillMasteryTier, SkillMasteryMeta> = {
  1: {
    tier: 1,
    name: '入门',
    powerMul: 1.0,
    effectChanceBonus: 0,
    mpDiscount: 0,
    nextProficiency: 120,
    breakthroughGold: 150,
    breakthroughPages: 2,
    summary: '初窥门径，发挥基础招式威力。',
  },
  2: {
    tier: 2,
    name: '精通',
    powerMul: 1.15,
    effectChanceBonus: 0.05,
    mpDiscount: 0,
    nextProficiency: 320,
    breakthroughGold: 380,
    breakthroughPages: 4,
    summary: '招式威力 +15%，控制/状态命中 +5%。',
  },
  3: {
    tier: 3,
    name: '大成',
    powerMul: 1.32,
    effectChanceBonus: 0.1,
    mpDiscount: 0.15,
    nextProficiency: 700,
    breakthroughGold: 880,
    breakthroughPages: 8,
    summary: '招式威力 +32%，命中 +10%，真气消耗 -15%。',
  },
  4: {
    tier: 4,
    name: '化境',
    powerMul: 1.55,
    effectChanceBonus: 0.15,
    mpDiscount: 0.2,
    nextProficiency: 0,
    breakthroughGold: 0,
    breakthroughPages: 0,
    summary: '登峰造极！威力 +55%、省蓝 20%，并解锁招牌绝技质变！',
  },
};

export function getSkillMasteryMeta(tier: SkillMasteryTier | undefined): SkillMasteryMeta {
  return SKILL_MASTERY_CONFIG[tier ?? 1] ?? SKILL_MASTERY_CONFIG[1];
}

/** 获取指定技能的化境质变说明文案（供驿馆与详情展示） */
export function getMasteryApexNote(skillId: string): string {
  switch (skillId) {
    case 'she_ming_yi_ji':
      return '化境质变：对 BOSS 造成 18% 最大生命重创，且自身掉血降至 28%！';
    case 'huo_shao_liao_yuan':
      return '化境质变：群体【灼烧】延长至 3 回合，灼烧伤害大幅提高！';
    case 'hua_di_cheng_lao':
      return '化境质变：冷却 -1 回合、破防延至 3 回合，施放额外回复 12 点真气！';
    case 'hui_chun_shu':
    case 'qing_nang_ji_shi':
      return '化境质变：治疗同时附加 2 回合【护盾】，大幅稳固血线！';
    case 'feng_yan_chen_mo':
    case 'zhen_tian_xuan_yun':
    case 'xian_zhen_tie_bi':
      return '化境质变：冷却 -1 回合、控制命中拉满，高频断大游刃有余！';
    default:
      return '化境质变：威力提升至 155%、真气消耗降低 20%！';
  }
}

/**
 * 计算某角色在当前技能境界下实际生效的技能参数（供战斗结算与 HUD 按钮统一读取）
 */
export function getEffectiveSkillDef(skillId: string, tier: SkillMasteryTier = 1): SkillDef {
  const base = getSkillDef(skillId);
  if (tier <= 1 || base.kind === 'basic') {
    return base;
  }

  const meta = getSkillMasteryMeta(tier);
  const effective: SkillDef = {
    ...base,
    mpCost: base.mpCost > 0 ? Math.max(4, Math.round(base.mpCost * (1 - meta.mpDiscount))) : 0,
    power: Math.round(base.power * meta.powerMul * 100) / 100,
    effects: base.effects
      ? base.effects.map((e) => ({
          ...e,
          chance: Math.min(1, Math.round((e.chance + meta.effectChanceBonus) * 100) / 100),
          valueScale: e.valueScale ? Math.round(e.valueScale * meta.powerMul * 100) / 100 : undefined,
        }))
      : undefined,
  };

  // === 招牌技能境界质变规则与动态描述同步 ===
  if (skillId === 'she_ming_yi_ji') {
    const bossPctTable: Record<SkillMasteryTier, number> = { 1: 0.14, 2: 0.155, 3: 0.165, 4: 0.18 };
    const normalPctTable: Record<SkillMasteryTier, number> = { 1: 0.3, 2: 0.33, 3: 0.36, 4: 0.4 };
    const selfCostTable: Record<SkillMasteryTier, number> = { 1: 0.35, 2: 0.33, 3: 0.31, 4: 0.28 };
    effective.bossMaxHpPercent = bossPctTable[tier];
    effective.targetMaxHpPercent = normalPctTable[tier];
    effective.selfMaxHpCostPercent = selfCostTable[tier];
    const selfPct = Math.round(effective.selfMaxHpCostPercent * 100);
    const normPct = Math.round(effective.targetMaxHpPercent * 100);
    const bossPct = Math.round(effective.bossMaxHpPercent * 1000) / 10;
    effective.description = `消耗自身 ${selfPct}% 最大生命（至少保留 1 点），按目标最大生命造成重创（普通 ${normPct}% / BOSS ${bossPct}%），配合回血奇效！`;
  } else if (skillId === 'huo_shao_liao_yuan') {
    if (tier >= 4 && effective.effects) {
      effective.effects = effective.effects.map((e) =>
        e.status === 'burn' ? { ...e, duration: 3 } : e,
      );
      effective.description = `江东火计席卷敌方全体（威力 ${Math.round(meta.powerMul * 100)}%），并附加 3 回合高额【灼烧】持续扣血！`;
    } else {
      effective.description = `江东火计席卷敌方全体（威力 ${Math.round(meta.powerMul * 100)}%），并高概率附加 2 回合【灼烧】持续扣血。`;
    }
  } else if (skillId === 'hua_di_cheng_lao') {
    if (tier >= 3 && effective.cooldown > 1) {
      effective.cooldown -= 1;
    }
    if (tier >= 4 && effective.effects) {
      effective.effects = effective.effects.map((e) =>
        e.status === 'defenseDown' ? { ...e, duration: 3 } : e,
      );
      effective.bonusMpRestore = 12;
      effective.description =
        '布下玄阵禁锢目标 1 回合并附加 3 回合【破防】，施放后回复 12 点真气，可强行打断 BOSS 任意蓄力大招！';
    } else {
      effective.description = `布下玄阵禁锢目标 1 回合并附加 2 回合【破防】（威力 ${Math.round(meta.powerMul * 100)}%），可强行打断 BOSS 任意蓄力大招。`;
    }
  } else if (
    skillId === 'feng_yan_chen_mo' ||
    skillId === 'zhen_tian_xuan_yun' ||
    skillId === 'xian_zhen_tie_bi'
  ) {
    if (tier >= 4 && effective.cooldown > 1) {
      effective.cooldown -= 1;
    }
    effective.description = `${base.description}（${meta.name}：威力 ${Math.round(meta.powerMul * 100)}%，命中 +${Math.round(meta.effectChanceBonus * 100)}%）`;
  } else if (skillId === 'hui_chun_shu' || skillId === 'qing_nang_ji_shi') {
    if (tier >= 4) {
      effective.effects = [
        ...(effective.effects ?? []),
        { status: 'shield', duration: 2, chance: 1.0, valueScale: 0.9 },
      ];
      effective.description = `${base.description}（化境：治疗量 ${Math.round(meta.powerMul * 100)}%，并额外附加 2 回合【护盾】！）`;
    } else {
      effective.description = `${base.description}（${meta.name}：治疗量 ${Math.round(meta.powerMul * 100)}%）`;
    }
  } else {
    effective.description = `${base.description}（${meta.name}：威力 ${Math.round(meta.powerMul * 100)}%）`;
  }

  return effective;
}
