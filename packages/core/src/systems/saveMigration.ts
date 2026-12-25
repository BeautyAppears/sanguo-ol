import { CODEX_UNIT_IDS, MAX_UNIT_STAR } from '../data/bonds.js';
import { HERO_CLASSES } from '../data/classes.js';
import { getEncounterDef } from '../data/encounters.js';
import { getEquipAffixDef, MAX_SLOT_ENHANCE_LEVEL } from '../data/forge.js';
import { ITEMS } from '../data/items.js';
import { generateMarketListings } from '../data/market.js';
import { SKILLS } from '../data/skills.js';
import { getInnateTraitDef } from '../data/traits.js';
import { UNIT_TEMPLATES } from '../data/units.js';
import type { EquipSlot, GameState, HeroClassId, QualityTier, RosterUnit } from '../types/index.js';
import { deepClone } from '../utils/clone.js';
import { runStatPipeline } from './statPipeline.js';

export const CURRENT_SAVE_VERSION = 5;

const VALID_HERO_CLASSES = new Set<string>(Object.keys(HERO_CLASSES));
const VALID_QUALITIES = new Set<QualityTier>(['common', 'fine', 'rare', 'epic', 'legendary']);
const VALID_SLOTS: EquipSlot[] = ['weapon', 'helmet', 'armor', 'bracer', 'boots'];

function isFinitePositive(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n > 0;
}

function isFiniteNonNegative(n: unknown): n is number {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0;
}

function inferHeroClassId(unit: RosterUnit, topLevelClassId: unknown): HeroClassId | undefined {
  if (typeof unit.heroClassId === 'string' && VALID_HERO_CLASSES.has(unit.heroClassId)) {
    return unit.heroClassId as HeroClassId;
  }
  if (typeof topLevelClassId === 'string' && VALID_HERO_CLASSES.has(topLevelClassId)) {
    return topLevelClassId as HeroClassId;
  }
  if (typeof unit.templateId === 'string' && unit.templateId.startsWith('hero_')) {
    const inferred = unit.templateId.slice('hero_'.length);
    if (VALID_HERO_CLASSES.has(inferred)) {
      return inferred as HeroClassId;
    }
  }
  return undefined;
}

/** 规范化单个角色持久化对象（自动迁移旧版 2 槽装备、旧档主角职业、品质/灵气与技能熟练度） */
export function normalizeRosterUnit(raw: RosterUnit, topLevelClassId?: unknown): RosterUnit {
  const unit = deepClone(raw);
  const eq: Partial<Record<EquipSlot, string>> = { ...(unit.equipment ?? {}) };
  if (!eq.weapon && unit.weaponId) eq.weapon = unit.weaponId;
  if (!eq.armor && unit.armorId) eq.armor = unit.armorId;
  unit.equipment = eq;
  unit.weaponId = eq.weapon;
  unit.armorId = eq.armor;

  // 修复 #12：旧档只在顶层保留 heroClassId 时，自动补齐到主角实例避免晋升无双觉醒错误天赋
  if (unit.isHero) {
    const inferred = inferHeroClassId(unit, topLevelClassId);
    if (inferred) {
      unit.heroClassId = inferred;
    }
  }

  if (!unit.quality || !VALID_QUALITIES.has(unit.quality)) {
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
  unit.star =
    typeof unit.star === 'number' && Number.isFinite(unit.star)
      ? Math.max(0, Math.min(MAX_UNIT_STAR, Math.floor(unit.star)))
      : 0;
  unit.skillMastery =
    unit.skillMastery && typeof unit.skillMastery === 'object' ? unit.skillMastery : {};
  if (Array.isArray(unit.skillIds)) {
    for (const sid of unit.skillIds) {
      if (!unit.skillMastery[sid]) {
        unit.skillMastery[sid] = { tier: 1, proficiency: 0 };
      }
    }
  }
  if (unit.innateTraitId && !getInnateTraitDef(unit.innateTraitId)) {
    unit.innateTraitId = undefined;
  }
  if (unit.slotEnhancements && typeof unit.slotEnhancements === 'object') {
    const cleanEnh: NonNullable<RosterUnit['slotEnhancements']> = {};
    for (const slot of VALID_SLOTS) {
      const rec = unit.slotEnhancements[slot];
      if (!rec || typeof rec !== 'object') continue;
      const level =
        typeof rec.level === 'number' && Number.isFinite(rec.level)
          ? Math.max(0, Math.min(MAX_SLOT_ENHANCE_LEVEL, Math.floor(rec.level)))
          : 0;
      const affixId =
        typeof rec.affixId === 'string' && getEquipAffixDef(rec.affixId) ? rec.affixId : undefined;
      if (level > 0 || affixId) {
        cleanEnh[slot] = { level, affixId };
      }
    }
    unit.slotEnhancements = cleanEnh;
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

function validateStatsBlock(stats: unknown, allowZeroMaxHp: boolean, label: string): void {
  if (!stats || typeof stats !== 'object') {
    throw new Error(`存档损坏：角色缺少 ${label} 属性数据。`);
  }
  const s = stats as Record<string, unknown>;
  const checkHp = allowZeroMaxHp ? isFiniteNonNegative : isFinitePositive;
  if (
    !checkHp(s.maxHp) ||
    !isFiniteNonNegative(s.maxMp) ||
    !isFiniteNonNegative(s.atk) ||
    !isFiniteNonNegative(s.def) ||
    !isFiniteNonNegative(s.spd)
  ) {
    throw new Error(`存档损坏：角色 ${label} 数值无效。`);
  }
}

/** 严苛校验迁移后的候选存档，杜绝损坏或未来版本的 JSON 覆盖正常自动档 */
function validateMigratedState(candidate: GameState): void {
  if (!candidate.playerName.trim()) {
    throw new Error('存档无效：缺少玩家侠名。');
  }
  if (!VALID_HERO_CLASSES.has(candidate.heroClassId)) {
    throw new Error(`存档无效：未知主角职业 ${String(candidate.heroClassId)}。`);
  }
  if (!isFiniteNonNegative(candidate.gold)) {
    throw new Error('存档无效：铜钱数值异常。');
  }
  if (!Array.isArray(candidate.roster) || candidate.roster.length === 0) {
    throw new Error('存档无效：角色名册为空。');
  }

  const seenUids = new Set<string>();
  const heroes: RosterUnit[] = [];

  for (const unit of candidate.roster) {
    if (!unit || typeof unit !== 'object' || typeof unit.uid !== 'string' || !unit.uid.trim()) {
      throw new Error('存档无效：存在缺少唯一标识的角色。');
    }
    if (seenUids.has(unit.uid)) {
      throw new Error(`存档无效：角色标识重复（${unit.uid}）。`);
    }
    seenUids.add(unit.uid);

    if (typeof unit.name !== 'string' || !unit.name.trim()) {
      throw new Error(`存档无效：角色 ${unit.uid} 缺少名称。`);
    }
    if (!Number.isInteger(unit.level) || unit.level < 1 || unit.level > 999) {
      throw new Error(`存档无效：角色 ${unit.name} 等级异常。`);
    }
    validateStatsBlock(unit.baseStats, false, `${unit.name}.baseStats`);
    validateStatsBlock(unit.growthPerLevel, true, `${unit.name}.growthPerLevel`);

    if (!Array.isArray(unit.skillIds) || unit.skillIds.length === 0) {
      throw new Error(`存档无效：角色 ${unit.name} 缺少技能列表。`);
    }
    for (const sid of unit.skillIds) {
      if (typeof sid !== 'string' || !SKILLS[sid]) {
        throw new Error(`存档无效：角色 ${unit.name} 包含未知技能 ${String(sid)}。`);
      }
    }

    if (!unit.appearance || typeof unit.appearance.textureKey !== 'string') {
      throw new Error(`存档无效：角色 ${unit.name} 缺少外观配置。`);
    }

    for (const slot of VALID_SLOTS) {
      const eqId = unit.equipment?.[slot];
      if (!eqId) continue;
      const def = ITEMS[eqId];
      if (!def || def.equipSlot !== slot) {
        throw new Error(`存档无效：角色 ${unit.name} 穿戴了非法装备 ${String(eqId)}。`);
      }
    }

    // 预试算属性管线，确保打开驿馆和进战场绝不会因缺失字段崩溃
    const computed = runStatPipeline(unit);
    if (!isFinitePositive(computed.maxHp) || !isFinitePositive(computed.spd)) {
      throw new Error(`存档无效：角色 ${unit.name} 面板属性异常。`);
    }

    if (unit.isHero) {
      heroes.push(unit);
    }
  }

  if (heroes.length !== 1) {
    throw new Error('存档无效：名册必须包含且仅包含一名主角。');
  }
  const heroUid = heroes[0].uid;

  if (!Array.isArray(candidate.partyIds) || candidate.partyIds.length === 0 || candidate.partyIds.length > 4) {
    throw new Error('存档无效：出战队列须包含 1~4 名角色。');
  }
  const seenParty = new Set<string>();
  for (const pid of candidate.partyIds) {
    if (typeof pid !== 'string' || !seenUids.has(pid) || seenParty.has(pid)) {
      throw new Error('存档无效：出战队列包含无效或重复的角色引用。');
    }
    seenParty.add(pid);
  }
  if (!seenParty.has(heroUid)) {
    throw new Error('存档无效：主角必须在出战队列中。');
  }

  for (const [itemId, qty] of Object.entries(candidate.inventory)) {
    if (!ITEMS[itemId] || !Number.isInteger(qty) || qty < 0) {
      throw new Error(`存档无效：行囊物品 ${itemId} 数量或类型非法。`);
    }
  }
}

/**
 * 版本化存档迁移管道（v1 -> v2 -> v3 -> v4）：
 * 先校验支持的版本号，迁移到候选对象后执行完整结构与数值校验，全部通过才返回。
 */
export function migrateSaveState(parsed: Partial<GameState>): GameState {
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('存档格式无效，请检查导入的 JSON 内容。');
  }

  // 修复 #2：拒绝不受支持的未来版本或非法版本号，避免静默降级覆盖
  if (parsed.version !== undefined) {
    if (
      typeof parsed.version !== 'number' ||
      !Number.isInteger(parsed.version) ||
      parsed.version < 1 ||
      parsed.version > CURRENT_SAVE_VERSION
    ) {
      throw new Error(
        `不支持的存档版本（v${String(parsed.version)}），当前仅支持 v1 ~ v${CURRENT_SAVE_VERSION}。`,
      );
    }
  }

  if (
    typeof parsed.playerName !== 'string' ||
    !Array.isArray(parsed.roster) ||
    !Array.isArray(parsed.partyIds) ||
    parsed.roster.length === 0
  ) {
    throw new Error('存档格式无效，缺少必要角色或队列字段。');
  }

  const now = Date.now();
  const clearedIds = Array.isArray(parsed.clearedStageIds) ? parsed.clearedStageIds : [];
  const defaultClearCounts: Record<string, number> = {};
  for (const sid of clearedIds) {
    defaultClearCounts[sid] = 1;
  }

  const incomingStats = parsed.questStats;
  const normalizedRoster = parsed.roster.map((u) =>
    normalizeRosterUnit(u, parsed.heroClassId),
  );

  const alreadyHasBothBandits =
    normalizedRoster.some((u) => u.templateId === 'bandit_alpha') &&
    normalizedRoster.some((u) => u.templateId === 'bandit_beta');

  // 向后兼容迁移名将谱图鉴：保留历史记录并自动回填当前名册中的所有非主将随从
  const validCodexSet = new Set(CODEX_UNIT_IDS);
  const codexSet = new Set<string>(
    Array.isArray(parsed.unlockedCodexIds)
      ? parsed.unlockedCodexIds.filter((id) => typeof id === 'string' && validCodexSet.has(id))
      : [],
  );
  for (const unit of normalizedRoster) {
    if (!unit.isHero && validCodexSet.has(unit.templateId)) {
      codexSet.add(unit.templateId);
    }
  }

  const candidate: GameState = {
    ...(parsed as GameState),
    version: CURRENT_SAVE_VERSION,
    heroClassId:
      typeof parsed.heroClassId === 'string' && VALID_HERO_CLASSES.has(parsed.heroClassId)
        ? (parsed.heroClassId as HeroClassId)
        : (normalizedRoster.find((u) => u.isHero)?.heroClassId ?? ('' as HeroClassId)),
    roster: normalizedRoster,
    createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
    updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
    gold: typeof parsed.gold === 'number' ? parsed.gold : 0,
    yuanbao:
      typeof parsed.yuanbao === 'number' && Number.isFinite(parsed.yuanbao) && parsed.yuanbao >= 0
        ? Math.floor(parsed.yuanbao)
        : 200,
    gachaPity:
      typeof parsed.gachaPity === 'number' && Number.isFinite(parsed.gachaPity) && parsed.gachaPity >= 0
        ? Math.floor(parsed.gachaPity)
        : 0,
    inventory: parsed.inventory && typeof parsed.inventory === 'object' ? { ...parsed.inventory } : {},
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
    pendingStoryId:
      typeof parsed.pendingStoryId === 'string' && parsed.pendingStoryId.trim()
        ? parsed.pendingStoryId
        : null,
    unlockedCodexIds: Array.from(codexSet),
    pendingEncounterId:
      typeof parsed.pendingEncounterId === 'string' && getEncounterDef(parsed.pendingEncounterId)
        ? parsed.pendingEncounterId
        : null,
    encounterCharges:
      typeof parsed.encounterCharges === 'number' && Number.isFinite(parsed.encounterCharges)
        ? Math.max(0, Math.min(3, Math.floor(parsed.encounterCharges)))
        : 1,
    recentEncounterIds: Array.isArray(parsed.recentEncounterIds)
      ? parsed.recentEncounterIds.filter((id): id is string => typeof id === 'string').slice(-6)
      : [],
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
          ? { ...parsed.flags.storyChoices }
          : {},
      seenStoryIds: Array.isArray(parsed.flags?.seenStoryIds)
        ? parsed.flags.seenStoryIds.filter((id): id is string => typeof id === 'string')
        : [],
    },
  };

  validateMigratedState(candidate);
  return candidate;
}
