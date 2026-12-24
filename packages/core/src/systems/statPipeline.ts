import { ITEMS } from '../data/items.js';
import { getQualityMeta } from '../data/quality.js';
import { getUnitPassiveTalent, isPassiveTalentUnlocked } from '../data/talents.js';
import type { BaseStats, EquipSlot, QualityTier, RosterUnit } from '../types/index.js';

const ALL_EQUIP_SLOTS: EquipSlot[] = ['weapon', 'helmet', 'armor', 'bracer', 'boots'];

/** 属性修饰器管线插件签名：面向未来坐骑、阵营羁绊、称号加成提供零侵入扩展点 */
export type StatModifierPlugin = (stats: BaseStats, unit: RosterUnit) => void;

/** 凡品~无双最多携带 3 个主动绝技（不含普攻），晋升【神品】解锁第 4 个主动绝技槽！ */
export function getMaxActiveSkillSlots(quality: QualityTier | undefined): number {
  return quality === 'legendary' ? 4 : 3;
}

const applyEquipmentPlugin: StatModifierPlugin = (stats, unit) => {
  const eqMap: Partial<Record<EquipSlot, string>> = {
    ...(unit.equipment ?? {}),
  };
  if (!eqMap.weapon && unit.weaponId) eqMap.weapon = unit.weaponId;
  if (!eqMap.armor && unit.armorId) eqMap.armor = unit.armorId;

  for (const slot of ALL_EQUIP_SLOTS) {
    const eqId = eqMap[slot];
    if (!eqId) continue;
    const bonus = ITEMS[eqId]?.statBonus;
    if (!bonus) continue;
    stats.maxHp += bonus.maxHp ?? 0;
    stats.maxMp += bonus.maxMp ?? 0;
    stats.atk += bonus.atk ?? 0;
    stats.def += bonus.def ?? 0;
    stats.spd += bonus.spd ?? 0;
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

/** 预留坐骑加成插槽：未来接入坐骑库后直接在此读取 unit.mountId 即可全局生效 */
const applyMountPluginPlaceholder: StatModifierPlugin = (_stats, _unit) => {
  // 未来坐骑系统按 unit.mountId 叠加速度与属性加成
};

const DEFAULT_STAT_PLUGINS: StatModifierPlugin[] = [
  applyEquipmentPlugin,
  applyPassiveTalentPlugin,
  applyMountPluginPlaceholder,
];

/**
 * 统一可扩展属性计算管线：
 * (基础 + 等级成长) × 品质倍率 -> [五槽装备插件] -> [无双被动插件] -> [预留坐骑/羁绊插件]
 */
export function runStatPipeline(
  unit: RosterUnit,
  extraPlugins: StatModifierPlugin[] = [],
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
    plugin(stats, unit);
  }
  return stats;
}
