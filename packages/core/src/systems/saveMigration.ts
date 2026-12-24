import { ITEMS } from '../data/items.js';
import { generateMarketListings } from '../data/market.js';
import { UNIT_TEMPLATES } from '../data/units.js';
import type { EquipSlot, GameState, RosterUnit } from '../types/index.js';
import { deepClone } from '../utils/clone.js';

export const CURRENT_SAVE_VERSION = 4;

/** 规范化单个角色持久化对象（自动迁移旧版 2 槽装备、补全品质/灵气/技能熟练度） */
export function normalizeRosterUnit(raw: RosterUnit): RosterUnit {
  const unit = deepClone(raw);
  const eq: Partial<Record<EquipSlot, string>> = { ...(unit.equipment ?? {}) };
  if (!eq.weapon && unit.weaponId) eq.weapon = unit.weaponId;
  if (!eq.armor && unit.armorId) eq.armor = unit.armorId;
  unit.equipment = eq;
  unit.weaponId = eq.weapon;
  unit.armorId = eq.armor;

  if (!unit.quality) {
    if (unit.isHero) {
      unit.quality = 'fine';
    } else {
      const tpl = UNIT_TEMPLATES[unit.templateId];
      unit.quality = tpl?.defaultQuality ?? 'common';
    }
  }
  if (typeof unit.refinementLuck !== 'number' || Number.isNaN(unit.refinementLuck)) {
    unit.refinementLuck = 0;
  }
  unit.skillMastery =
    unit.skillMastery && typeof unit.skillMastery === 'object' ? unit.skillMastery : {};
  for (const sid of unit.skillIds) {
    if (!unit.skillMastery[sid]) {
      unit.skillMastery[sid] = { tier: 1, proficiency: 0 };
    }
  }
  return unit;
}

function getItemPriceMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of Object.values(ITEMS)) {
    map[item.id] = item.price;
  }
  return map;
}

/**
 * 版本化存档迁移管道（v1 -> v2 -> v3 -> v4）：
 * 无论老玩家存的是最早期的 v1 档还是最新档，均平滑补齐新增扩展字段，永不崩溃丢档。
 */
export function migrateSaveState(parsed: Partial<GameState>): GameState {
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    typeof parsed.playerName !== 'string' ||
    !Array.isArray(parsed.roster) ||
    !Array.isArray(parsed.partyIds) ||
    parsed.roster.length === 0
  ) {
    throw new Error('存档格式无效，请检查导入的 JSON 内容。');
  }

  const now = Date.now();
  const clearedIds = Array.isArray(parsed.clearedStageIds) ? parsed.clearedStageIds : [];
  const defaultClearCounts: Record<string, number> = {};
  for (const sid of clearedIds) {
    defaultClearCounts[sid] = 1;
  }

  const incomingStats = parsed.questStats;
  const normalizedRoster = parsed.roster.map((u) => normalizeRosterUnit(u));

  // 老档如果已经由旧版序章拿过双盗贼，标记 strangerGiftTriggered = true 避免重复赠送
  const alreadyHasBothBandits =
    normalizedRoster.some((u) => u.templateId === 'bandit_alpha') &&
    normalizedRoster.some((u) => u.templateId === 'bandit_beta');

  return {
    ...(parsed as GameState),
    version: CURRENT_SAVE_VERSION,
    roster: normalizedRoster,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
    gold: typeof parsed.gold === 'number' ? parsed.gold : 0,
    inventory: parsed.inventory && typeof parsed.inventory === 'object' ? parsed.inventory : {},
    currentRegionId: parsed.currentRegionId ?? 'heifeng',
    clearedStageIds: clearedIds,
    completedQuestIds: Array.isArray(parsed.completedQuestIds) ? parsed.completedQuestIds : [],
    questStats: {
      stageClearCounts: {
        ...defaultClearCounts,
        ...(incomingStats?.stageClearCounts ?? {}),
      },
      stageDefeatCounts: {
        ...(incomingStats?.stageDefeatCounts ?? {}),
      },
      totalCaptures:
        typeof incomingStats?.totalCaptures === 'number' ? incomingStats.totalCaptures : 0,
      totalRefineUpgrades:
        typeof incomingStats?.totalRefineUpgrades === 'number'
          ? incomingStats.totalRefineUpgrades
          : 0,
    },
    reputation: {
      benevolence: parsed.reputation?.benevolence ?? 0,
      prestige: parsed.reputation?.prestige ?? 0,
      wisdom: parsed.reputation?.wisdom ?? 0,
    },
    tower: {
      highestFloor: parsed.tower?.highestFloor ?? 0,
      claimedMilestones: Array.isArray(parsed.tower?.claimedMilestones)
        ? parsed.tower.claimedMilestones
        : [],
    },
    titles: Array.isArray(parsed.titles) ? parsed.titles : ['初出茅庐'],
    claimedLetterIds: Array.isArray(parsed.claimedLetterIds) ? parsed.claimedLetterIds : [],
    marketListings: Array.isArray(parsed.marketListings)
      ? parsed.marketListings
      : generateMarketListings(getItemPriceMap(), 0, true),
    marketRefreshCount:
      typeof parsed.marketRefreshCount === 'number' ? parsed.marketRefreshCount : 0,
    wanderingMerchant: parsed.wanderingMerchant ?? null,
    flags: {
      prologueCompleted: Boolean(parsed.flags?.prologueCompleted),
      mentorAdopted: Boolean(parsed.flags?.mentorAdopted),
      strangerGiftTriggered: Boolean(
        parsed.flags?.strangerGiftTriggered ?? parsed.flags?.mentorAdopted ?? alreadyHasBothBandits,
      ),
      scamMerchantExposed: Boolean(parsed.flags?.scamMerchantExposed),
      chapterOneCleared: Boolean(parsed.flags?.chapterOneCleared),
      storyChoices:
        parsed.flags?.storyChoices && typeof parsed.flags.storyChoices === 'object'
          ? parsed.flags.storyChoices
          : {},
    },
  };
}
