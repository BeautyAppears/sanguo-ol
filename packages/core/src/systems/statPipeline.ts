import {
  applyPercentBonusToStats,
  computeActivePartyBonds,
  computeCodexBonus,
  getStarStatMultiplier,
} from '../data/bonds.js';
import { computeReputationBonus } from '../data/encounters.js';
import { ENHANCE_PCT_PER_LEVEL, getEquipAffixDef } from '../data/forge.js';
import { ITEMS } from '../data/items.js';
import { getQualityMeta } from '../data/quality.js';
import { getUnitPassiveTalent, isPassiveTalentUnlocked } from '../data/talents.js';
import { getInnateTraitDef } from '../data/traits.js';
import type { BaseStats, EquipSlot, PlayerReputation, QualityTier, RosterUnit } from '../types/index.js';

const ALL_EQUIP_SLOTS: EquipSlot[] = ['weapon', 'helmet', 'armor', 'bracer', 'boots'];

/** 属性管线上下文：用于叠加当前出战羁绊、名将谱图鉴与三维声望侠名光环加成 */
export interface StatPipelineContext {
  partyUnits?: RosterUnit[];
  unlockedCodexIds?: string[];
  reputation?: PlayerReputation;
}

/** 属性修饰器管线插件签名：面向坐骑、阵营羁绊、图鉴与称号加成提供零侵入扩展点 */
export type StatModifierPlugin = (stats: BaseStats, unit: RosterUnit, ctx?: StatPipelineContext) => void;

/** 凡品~无双最多携带 3 个主动绝技（不含普攻），晋升【神品】解锁第 4 个主动绝技槽！ */
export function getMaxActiveSkillSlots(quality: QualityTier | undefined): number {
  return quality === 'legendary' ? 4 : 3;
}

const applyStarPlugin: StatModifierPlugin = (stats, unit) => {
  if (!unit.star || unit.star <= 0) return;
  const mul = getStarStatMultiplier(unit.star);
  stats.maxHp = Math.round(stats.maxHp * mul.main);
  stats.maxMp = Math.round(stats.maxMp * mul.main);
  stats.atk = Math.round(stats.atk * mul.main);
  stats.def = Math.round(stats.def * mul.main);
  stats.spd = Math.round(stats.spd * mul.spd);
};

const applyEquipmentPlugin: StatModifierPlugin = (stats, unit) => {
  const eqMap: Partial<Record<EquipSlot, string>> = {
    ...(unit.equipment ?? {}),
  };
  if (!eqMap.weapon && unit.weaponId) eqMap.weapon = unit.weaponId;
  if (!eqMap.armor && unit.armorId) eqMap.armor = unit.armorId;

  for (const slot of ALL_EQUIP_SLOTS) {
    const eqId = eqMap[slot];
    const enh = unit.slotEnhancements?.[slot];
    const enhLevel = Math.max(0, Math.min(10, Math.floor(enh?.level ?? 0)));
    const mul = 1 + enhLevel * ENHANCE_PCT_PER_LEVEL;

    if (eqId) {
      const bonus = ITEMS[eqId]?.statBonus;
      if (bonus) {
        stats.maxHp += Math.round((bonus.maxHp ?? 0) * mul);
        stats.maxMp += Math.round((bonus.maxMp ?? 0) * mul);
        stats.atk += Math.round((bonus.atk ?? 0) * mul);
        stats.def += Math.round((bonus.def ?? 0) * mul);
        stats.spd += Math.round((bonus.spd ?? 0) * mul);
      }
    }

    // 槽位精炼词条（穿戴该槽位装备后激活，换更强装备自动永久继承）
    if (eqId && enh?.affixId) {
      const affix = getEquipAffixDef(enh.affixId);
      if (affix?.flatBonus) {
        stats.maxHp += affix.flatBonus.maxHp ?? 0;
        stats.maxMp += affix.flatBonus.maxMp ?? 0;
        stats.atk += affix.flatBonus.atk ?? 0;
        stats.def += affix.flatBonus.def ?? 0;
        stats.spd += affix.flatBonus.spd ?? 0;
      }
      if (affix?.pctBonus) {
        applyPercentBonusToStats(stats, affix.pctBonus);
      }
    }
  }
};

const applyPassiveTalentPlugin: StatModifierPlugin = (stats, unit) => {
  if (!isPassiveTalentUnlocked(unit.quality)) return;
  const talent = getUnitPassiveTalent(unit.templateId, unit.heroClassId);
  if (talent.speedBonusPercent) {
    stats.spd = Math.round(stats.spd * (1 + talent.speedBonusPercent));
  }
  if (talent.defBonusPercent) {
    stats.def = Math.round(stats.def * (1 + talent.defBonusPercent));
  }
};

/** 先天特性属性加成插件（招降随机觉醒的珍品/奇才/天命特性） */
const applyInnateTraitPlugin: StatModifierPlugin = (stats, unit) => {
  const trait = getInnateTraitDef(unit.innateTraitId);
  if (!trait) return;
  applyPercentBonusToStats(stats, trait.statPct);
};

/** 阵营共鸣 + 名将情缘羁绊 + 群雄名将谱 + 三维声望侠名光环插件 */
const applyBondsAndCodexPlugin: StatModifierPlugin = (stats, unit, ctx) => {
  if (!ctx) return;
  // 只有处于出战阵型中的角色享受阵营与情缘羁绊共鸣
  if (ctx.partyUnits && ctx.partyUnits.some((u) => u.uid === unit.uid)) {
    const { totalPct } = computeActivePartyBonds(ctx.partyUnits);
    applyPercentBonusToStats(stats, totalPct);
  }
  if (ctx.unlockedCodexIds && ctx.unlockedCodexIds.length > 0) {
    const codex = computeCodexBonus(ctx.unlockedCodexIds);
    if (codex.hpAtkDefPct > 0) {
      applyPercentBonusToStats(stats, {
        maxHp: codex.hpAtkDefPct,
        atk: codex.hpAtkDefPct,
        def: codex.hpAtkDefPct,
      });
    }
  }
  if (ctx.reputation) {
    const { totalPct } = computeReputationBonus(ctx.reputation);
    applyPercentBonusToStats(stats, totalPct);
  }
};

const DEFAULT_STAT_PLUGINS: StatModifierPlugin[] = [
  applyStarPlugin,
  applyInnateTraitPlugin,
  applyEquipmentPlugin,
  applyPassiveTalentPlugin,
  applyBondsAndCodexPlugin,
];

/**
 * 统一可扩展属性计算管线：
 * (基础 + 等级成长) × 品质倍率 -> [同名升星插件] -> [五槽装备插件] -> [无双被动插件] -> [阵营/名将羁绊 & 图鉴插件]
 */
export function runStatPipeline(
  unit: RosterUnit,
  extraPlugins: StatModifierPlugin[] = [],
  ctx?: StatPipelineContext,
): BaseStats {
  const levelOffset = Math.max(0, unit.level - 1);
  const qMul = getQualityMeta(unit.quality).statMultiplier;

  const stats: BaseStats = {
    maxHp: Math.round((unit.baseStats.maxHp + unit.growthPerLevel.maxHp * levelOffset) * qMul),
    maxMp: Math.round((unit.baseStats.maxMp + unit.growthPerLevel.maxMp * levelOffset) * qMul),
    atk: Math.round((unit.baseStats.atk + unit.growthPerLevel.atk * levelOffset) * qMul),
    def: Math.round((unit.baseStats.def + unit.growthPerLevel.def * levelOffset) * qMul),
    spd: Math.round(
      (unit.baseStats.spd + unit.growthPerLevel.spd * levelOffset) * (1 + (qMul - 1) * 0.45),
    ),
  };

  for (const plugin of [...DEFAULT_STAT_PLUGINS, ...extraPlugins]) {
    plugin(stats, unit, ctx);
  }
  return stats;
}
