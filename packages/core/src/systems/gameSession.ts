import { computeRosterUnitStats, type RngFn } from '../battle/engine.js';
import {
  calcDismissRewards,
  CODEX_UNIT_IDS,
  getLockedSignatureSkills,
  MAX_UNIT_STAR,
} from '../data/bonds.js';
import { HERO_CLASSES } from '../data/classes.js';
import { getEncounterDef, pickRandomEncounter } from '../data/encounters.js';
import {
  AFFIX_UNLOCK_ENHANCE_LEVEL,
  GACHA_EPIC_ITEMS,
  GACHA_EPIC_UNITS,
  GACHA_GOLD_PITY_THRESHOLD,
  GACHA_LEGENDARY_ITEMS,
  GACHA_LEGENDARY_UNITS,
  GACHA_RARE_DROPS,
  GACHA_SINGLE_COST,
  GACHA_TEN_COST,
  GACHA_UNLOCK_LEVEL,
  getBattleReviveYuanbaoCost,
  getEquipAffixDef,
  getSlotEnhanceCost,
  MAX_BATTLE_REVIVES,
  MAX_SLOT_ENHANCE_LEVEL,
  rollEquipAffix,
  type GachaRewardItem,
} from '../data/forge.js';
import { getItemDef, ITEMS } from '../data/items.js';
import { generateMarketListings } from '../data/market.js';
import { getSkillMasteryMeta } from '../data/mastery.js';
import { MENTOR_LETTERS } from '../data/mentor.js';
import { getQualityMeta } from '../data/quality.js';
import { SIDE_QUESTS } from '../data/quests.js';
import { getRegionDef, REGIONS } from '../data/regions.js';
import { getSellUnitPrice, REGION_SHOPS, rollWanderingMerchant } from '../data/shops.js';
import { getSkillDef } from '../data/skills.js';
import { ALL_STAGES, getStageDef } from '../data/stages.js';
import { STORY_SCENES } from '../data/story.js';
import { getTowerFloorDef } from '../data/tower.js';
import {
  getInnateTraitDef,
  getInnateTraitRarityRank,
  rollInnateTrait,
} from '../data/traits.js';
import { getUnitTemplate } from '../data/units.js';
import type {
  BattleReward,
  EquipSlot,
  GameState,
  HeroClassId,
  MarketListing,
  MentorLetter,
  QualityTier,
  RegionId,
  RosterUnit,
  SideQuestDef,
  SkillMasteryRecord,
  SkillMasteryTier,
} from '../types/index.js';
import { evaluateListingFraud } from './fraudDetector.js';
import { CURRENT_SAVE_VERSION, migrateSaveState, normalizeRosterUnit } from './saveMigration.js';
import { getMaxActiveSkillSlots } from './statPipeline.js';
import { deepClone } from '../utils/clone.js';

export const SAVE_SCHEMA_VERSION = CURRENT_SAVE_VERSION;
export const MAX_PARTY_SIZE = 4;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

/** 阶梯二次经验曲线：前期流畅、中后期更有厚重成长节奏，避免一小时速通 */
export function calcMaxExpForLevel(level: number): number {
  const step = Math.max(0, level - 1);
  return 120 + step * 95 + step * step * 18;
}

export { normalizeRosterUnit };

/** 根据随从模板实例化一名可养成角色 */
export function instantiateFollower(
  templateId: string,
  level: number,
  originTag: string,
  qualityOverride?: QualityTier,
  innateTraitId?: string,
): RosterUnit {
  const tpl = getUnitTemplate(templateId);
  const unit: RosterUnit = {
    uid: nextUid(templateId),
    templateId: tpl.id,
    name: tpl.name,
    title: tpl.title,
    faction: tpl.faction,
    isHero: false,
    quality: qualityOverride ?? tpl.defaultQuality ?? 'common',
    star: 0,
    refinementLuck: 0,
    level,
    exp: 0,
    maxExp: calcMaxExpForLevel(level),
    hp: 1,
    mp: 1,
    baseStats: { ...tpl.baseStats },
    growthPerLevel: { ...tpl.growthPerLevel },
    skillIds: [...tpl.skillIds],
    equipment: {},
    innateTraitId,
    appearance: { ...tpl.appearance },
    originTag,
  };
  const stats = computeRosterUnitStats(unit);
  unit.hp = stats.maxHp;
  unit.mp = stats.maxMp;
  return unit;
}

function getItemPriceMap(): Record<string, number> {
  const map: Record<string, number> = {};
  for (const item of Object.values(ITEMS)) {
    map[item.id] = item.price;
  }
  return map;
}

/** 创建一份全新游戏存档（主角选定初始职业流派） */
export function createNewGameState(playerName: string, heroClassId: HeroClassId): GameState {
  const cleanName = playerName.trim() || '乱世少侠';
  const cls = HERO_CLASSES[heroClassId];
  const heroUid = nextUid('hero');
  const hero: RosterUnit = {
    uid: heroUid,
    templateId: `hero_${heroClassId}`,
    name: cleanName,
    title: `${cls.name} · ${cls.title}`,
    faction: cls.faction,
    isHero: true,
    heroClassId,
    quality: 'fine',
    star: 0,
    refinementLuck: 0,
    level: 1,
    exp: 0,
    maxExp: calcMaxExpForLevel(1),
    hp: cls.baseStats.maxHp,
    mp: cls.baseStats.maxMp,
    baseStats: { ...cls.baseStats },
    growthPerLevel: { ...cls.growthPerLevel },
    skillIds: [...cls.starterSkillIds],
    equipment: {},
    appearance: { ...cls.appearance },
    originTag: '主角',
  };
  const heroStats = computeRosterUnitStats(hero);
  hero.hp = heroStats.maxHp;
  hero.mp = heroStats.maxMp;

  const now = Date.now();
  return {
    version: SAVE_SCHEMA_VERSION,
    createdAt: now,
    updatedAt: now,
    playerName: cleanName,
    heroClassId,
    gold: 180,
    yuanbao: 200,
    gachaPity: 0,
    partyIds: [heroUid],
    roster: [hero],
    inventory: {
      jin_chuang_yao: 4,
      qing_xin_dan: 2,
      chu_ji_zhao_xiang_fu: 3,
      huan_hun_san: 1,
      xi_sui_dan: 2,
      wu_xue_can_ye: 3,
      xuan_tie_shi: 6,
      boots_swift_cloth: 1,
    },
    currentRegionId: 'heifeng',
    clearedStageIds: [],
    completedQuestIds: [],
    questStats: {
      stageClearCounts: {},
      stageDefeatCounts: {},
      totalCaptures: 0,
      totalRefineUpgrades: 0,
    },
    reputation: {
      benevolence: 0,
      prestige: 0,
      wisdom: 0,
    },
    tower: {
      highestFloor: 0,
      claimedMilestones: [],
    },
    flags: {
      prologueCompleted: false,
      mentorAdopted: false,
      strangerGiftTriggered: false,
      scamMerchantExposed: false,
      chapterOneCleared: false,
      storyChoices: {},
      seenStoryIds: [],
    },
    titles: ['初出茅庐'],
    claimedLetterIds: [],
    marketListings: generateMarketListings(getItemPriceMap(), 0, true),
    marketRefreshCount: 0,
    wanderingMerchant: null,
    pendingStoryId: null,
    unlockedCodexIds: [],
    pendingEncounterId: null,
    encounterCharges: 1,
    recentEncounterIds: [],
  };
}

const VALID_CODEX_SET = new Set(CODEX_UNIT_IDS);

function registerCodexUnit(state: GameState, templateId: string): boolean {
  if (!VALID_CODEX_SET.has(templateId)) return false;
  state.unlockedCodexIds = state.unlockedCodexIds ?? [];
  if (!state.unlockedCodexIds.includes(templateId)) {
    state.unlockedCodexIds.push(templateId);
    // 首次点亮群雄名将谱新图鉴，自动赠送 40 元宝收集奖励
    state.yuanbao = (state.yuanbao ?? 0) + 40;
    return true;
  }
  return false;
}

/** 计算角色在当前存档语境下的真实五维（含星级、先天特性、装备、无双被动、当前出战羁绊、名将谱图鉴与声望侠名光环） */
export function computeUnitStatsInGame(state: GameState, unit: RosterUnit) {
  const partyUnits = state.partyIds
    .map((id) => state.roster.find((u) => u.uid === id))
    .filter((u): u is RosterUnit => Boolean(u));
  return computeRosterUnitStats(unit, {
    partyUnits,
    unlockedCodexIds: state.unlockedCodexIds,
    reputation: state.reputation,
  });
}

/** 清除已阅读/抉择完成的待处理剧情标记 */
export function clearPendingStory(prev: GameState, storyId?: string): GameState {
  const state = deepClone(prev);
  if (!storyId || state.pendingStoryId === storyId) {
    state.pendingStoryId = null;
    state.updatedAt = Date.now();
  }
  return state;
}

/** 标记一段战前/中段剧情已阅览，避免反复刷同一关卡时重复弹出 */
export function markStorySeen(prev: GameState, storyId: string): GameState {
  const state = deepClone(prev);
  state.flags.seenStoryIds = state.flags.seenStoryIds ?? [];
  if (!state.flags.seenStoryIds.includes(storyId)) {
    state.flags.seenStoryIds.push(storyId);
    state.updatedAt = Date.now();
  }
  return state;
}

/** 完成序章《乱世初启》：玩家孤身启程（不再强制白送双盗贼，保留新手村隐藏奇遇的感动） */
export function completePrologueOnly(prev: GameState): GameState {
  const state = deepClone(prev);
  state.flags.prologueCompleted = true;
  state.updatedAt = Date.now();
  return state;
}

/**
 * 新手村隐藏奇遇《陌路赠贼》：
 * 在城郊「官道破贼」接连落败 2 次后触发，无名侠客赠予双盗贼后转身消失在人群中，
 * 同时帮队伍休整回满状态，方便少侠立刻带着双盗贼杀回去雪耻！
 */
export function triggerStrangerGiftEvent(prev: GameState): GameState {
  const state = deepClone(prev);
  if (state.flags.strangerGiftTriggered) {
    return state;
  }

  const thiefA = instantiateFollower('bandit_alpha', 1, '无名侠客相赠');
  const thiefB = instantiateFollower('bandit_beta', 1, '无名侠客相赠');

  state.roster.push(thiefA, thiefB);
  registerCodexUnit(state, thiefA.templateId);
  registerCodexUnit(state, thiefB.templateId);
  for (const follower of [thiefA, thiefB]) {
    if (state.partyIds.length < MAX_PARTY_SIZE) {
      state.partyIds.push(follower.uid);
    }
  }

  for (const unit of state.roster) {
    const stats = computeUnitStatsInGame(state, unit);
    unit.hp = stats.maxHp;
    unit.mp = stats.maxMp;
  }

  state.flags.strangerGiftTriggered = true;
  state.flags.mentorAdopted = true;
  if (!state.titles.includes('陌路恩情')) {
    state.titles.push('陌路恩情');
  }
  state.updatedAt = Date.now();
  return state;
}

/** 常规战败惩戒：出战全员重伤撤回（1 HP），赋予【驿馆免费休整】真实的 RPG 意义 */
export function applyPartyDefeatInjury(prev: GameState): GameState {
  const state = deepClone(prev);
  for (const uid of state.partyIds) {
    const unit = state.roster.find((u) => u.uid === uid);
    if (!unit) continue;
    unit.hp = 1;
    unit.mp = Math.min(unit.mp, Math.max(0, Math.floor(computeRosterUnitStats(unit).maxMp * 0.2)));
  }
  state.updatedAt = Date.now();
  return state;
}

/** 检测出战队列是否尚有战败重伤（1 HP）未在驿馆休整的成员 */
export function hasCriticallyInjuredParty(state: GameState): boolean {
  return state.partyIds.some((uid) => {
    const unit = state.roster.find((u) => u.uid === uid);
    return Boolean(unit && unit.hp <= 1);
  });
}

/** 记录关卡战败次数，并判断是否触发新手村【无名侠客赠双盗贼】隐藏奇遇 */
export function recordStageDefeat(
  prev: GameState,
  stageId: string,
): { state: GameState; triggeredStrangerGift: boolean } {
  const state = deepClone(prev);
  state.questStats = state.questStats ?? {
    stageClearCounts: {},
    stageDefeatCounts: {},
    totalCaptures: 0,
    totalRefineUpgrades: 0,
  };
  state.questStats.stageDefeatCounts = state.questStats.stageDefeatCounts ?? {};
  const nextCount = (state.questStats.stageDefeatCounts[stageId] ?? 0) + 1;
  state.questStats.stageDefeatCounts[stageId] = nextCount;
  state.updatedAt = Date.now();

  const shouldTrigger =
    stageId === 'ch1_stage1' && nextCount >= 2 && !state.flags.strangerGiftTriggered;

  if (shouldTrigger) {
    return { state: triggerStrangerGiftEvent(state), triggeredStrangerGift: true };
  }
  return { state: applyPartyDefeatInjury(state), triggeredStrangerGift: false };
}

/** 应用剧情分支选项：记录性格声望（仁义/威望/智谋）、写入 storyChoices 并发放差异奖励 */
export function applyStoryChoice(
  prev: GameState,
  sceneId: string,
  optionId: string,
): { state: GameState; ok: boolean; epilogueText?: string; message: string } {
  const state = deepClone(prev);
  const scene = STORY_SCENES[sceneId];
  const choice = scene?.choice;
  if (!choice) {
    return { state, ok: false, message: '该剧情没有可选分支。' };
  }
  const option = choice.options.find((o) => o.id === optionId);
  if (!option) {
    return { state, ok: false, message: '无效的剧情分支选项。' };
  }

  state.flags.storyChoices = state.flags.storyChoices ?? {};
  // 同一剧情分支仅发一次奖励，重温剧情不会刷物资
  if (state.flags.storyChoices[choice.choiceKey]) {
    return {
      state,
      ok: true,
      epilogueText: option.epilogueText,
      message: '已重温这段江湖抉择。',
    };
  }

  state.flags.storyChoices[choice.choiceKey] = option.id;
  state.reputation = state.reputation ?? { benevolence: 0, prestige: 0, wisdom: 0 };
  if (option.reputationDelta) {
    state.reputation.benevolence += option.reputationDelta.benevolence ?? 0;
    state.reputation.prestige += option.reputationDelta.prestige ?? 0;
    state.reputation.wisdom += option.reputationDelta.wisdom ?? 0;
  }
  if (option.rewardGold) {
    state.gold += option.rewardGold;
  }
  for (const reward of option.rewardItems ?? []) {
    state.inventory[reward.itemId] = (state.inventory[reward.itemId] ?? 0) + reward.quantity;
  }
  if (option.rewardTitle && !state.titles.includes(option.rewardTitle)) {
    state.titles.push(option.rewardTitle);
  }
  if (state.pendingStoryId === sceneId) {
    state.pendingStoryId = null;
  }
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    epilogueText: option.epilogueText,
    message: `抉择已铭记：【${option.label}】！`,
  };
}

/** 保持旧 API 兼容导出（内部改为调用无名侠客赠双贼逻辑） */
export function completePrologueAndAdopt(prev: GameState): GameState {
  const withPrologue = completePrologueOnly(prev);
  return triggerStrangerGiftEvent(withPrologue);
}

/** 驿馆免费休整：全员回复满血满蓝（按当前羁绊与图鉴后的真实上限回满） */
export function restAtTavern(prev: GameState): GameState {
  const state = deepClone(prev);
  for (const unit of state.roster) {
    const stats = computeUnitStatsInGame(state, unit);
    unit.hp = stats.maxHp;
    unit.mp = stats.maxMp;
  }
  state.updatedAt = Date.now();
  return state;
}

/** 驿馆编队调整：上下阵切换（主角不可离队，最多 4 人出战） */
export function togglePartyMember(prev: GameState, uid: string): { state: GameState; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) {
    return { state, message: '未找到该角色' };
  }
  const idx = state.partyIds.indexOf(uid);
  if (idx >= 0) {
    if (unit.isHero) {
      return { state, message: '主角为队伍核心，不可移出出战队列。' };
    }
    state.partyIds.splice(idx, 1);
    state.updatedAt = Date.now();
    return { state, message: `已将【${unit.name}】寄存至驿馆休息。` };
  }

  if (state.partyIds.length >= MAX_PARTY_SIZE) {
    return { state, message: `出战队列最多 ${MAX_PARTY_SIZE} 人，请先将一名随从寄存回驿馆。` };
  }
  state.partyIds.push(uid);
  state.updatedAt = Date.now();
  return { state, message: `已编入【${unit.name}】随行出战！` };
}

/** 调整出战角色在 1~4 号站位中的顺序（左移 -1 / 右移 +1） */
export function movePartyMember(
  prev: GameState,
  uid: string,
  delta: -1 | 1,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const idx = state.partyIds.indexOf(uid);
  if (idx < 0) {
    return { state, ok: false, message: '该角色不在出战队列中。' };
  }
  const targetIdx = idx + delta;
  if (targetIdx < 0 || targetIdx >= state.partyIds.length) {
    return { state, ok: false, message: '已经处于最边侧站位。' };
  }
  [state.partyIds[idx], state.partyIds[targetIdx]] = [
    state.partyIds[targetIdx],
    state.partyIds[idx],
  ];
  state.updatedAt = Date.now();
  const unit = state.roster.find((u) => u.uid === uid);
  return {
    state,
    ok: true,
    message: `已将【${unit?.name ?? '角色'}】调整至 ${targetIdx + 1} 号站位！`,
  };
}

/** 快速互换两个出战站位（点击位置 A 再点位置 B 立即对调） */
export function swapPartySlots(
  prev: GameState,
  indexA: number,
  indexB: number,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  if (
    indexA === indexB ||
    indexA < 0 ||
    indexB < 0 ||
    indexA >= state.partyIds.length ||
    indexB >= state.partyIds.length
  ) {
    return { state, ok: false, message: '请选择两个不同的出战位置。' };
  }
  [state.partyIds[indexA], state.partyIds[indexB]] = [
    state.partyIds[indexB],
    state.partyIds[indexA],
  ];
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `已互换 ${indexA + 1} 号位与 ${indexB + 1} 号位站位！`,
  };
}

function returnUnitEquipmentToInventory(state: GameState, unit: RosterUnit): number {
  let returned = 0;
  const eq = unit.equipment ?? {};
  for (const itemId of Object.values(eq)) {
    if (!itemId) continue;
    state.inventory[itemId] = (state.inventory[itemId] ?? 0) + 1;
    returned += 1;
  }
  unit.equipment = {};
  unit.weaponId = undefined;
  unit.armorId = undefined;
  return returned;
}

/** 同名合魄升星：消耗一名未上阵的同名随从为主力提升 1 星（最高 5 星，每星永久加全属性，自动退还素材装备） */
export function fuseDuplicateUnit(
  prev: GameState,
  targetUid: string,
  fodderUid: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  if (targetUid === fodderUid) {
    return { state, ok: false, message: '不能消耗自身进行合魄升星。' };
  }
  const target = state.roster.find((u) => u.uid === targetUid);
  const fodder = state.roster.find((u) => u.uid === fodderUid);
  if (!target || !fodder) {
    return { state, ok: false, message: '未找到对应的武将角色。' };
  }
  if (fodder.isHero) {
    return { state, ok: false, message: '主角不可作为合魄素材。' };
  }
  if (state.partyIds.includes(fodderUid)) {
    return { state, ok: false, message: '请先将素材随从寄存至驿馆后再合魄升星。' };
  }
  if (target.templateId !== fodder.templateId) {
    return { state, ok: false, message: '仅支持同名同模板武将互相合魄升星。' };
  }
  const curStar = target.star ?? 0;
  if (curStar >= MAX_UNIT_STAR) {
    return { state, ok: false, message: `【${target.name}】已达满星 ★${MAX_UNIT_STAR}，无需继续合魄！` };
  }

  const returnedEq = returnUnitEquipmentToInventory(state, fodder);
  state.roster = state.roster.filter((u) => u.uid !== fodderUid);
  const gainStars = Math.max(1, 1 + (fodder.star ?? 0));
  target.star = Math.min(MAX_UNIT_STAR, curStar + gainStars);

  // 合魄时若素材拥有更稀有（或主力尚无）的先天特性，自动择优传承高稀有特性
  let inheritedTraitName: string | null = null;
  if (
    fodder.innateTraitId &&
    getInnateTraitRarityRank(fodder.innateTraitId) > getInnateTraitRarityRank(target.innateTraitId)
  ) {
    target.innateTraitId = fodder.innateTraitId;
    inheritedTraitName = getInnateTraitDef(fodder.innateTraitId)?.name ?? null;
  }

  registerCodexUnit(state, target.templateId);

  const afterStats = computeUnitStatsInGame(state, target);
  target.hp = Math.min(afterStats.maxHp, Math.max(target.hp, afterStats.maxHp));
  target.mp = Math.min(afterStats.maxMp, Math.max(target.mp, afterStats.maxMp));
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: `★ 合魄成功！【${target.name}】晋升至 ★${target.star}${
      inheritedTraitName ? `，并传承先天特性【${inheritedTraitName}】` : ''
    }${returnedEq > 0 ? `（退还 ${returnedEq} 件装备）` : ''}！`,
  };
}

/** 驿馆遣散 / 传功：遣散未上阵的多余非主将随从，退还穿戴装备并返还铜钱、武学残页与洗髓丹 */
export function dismissFollower(
  prev: GameState,
  uid: string,
): {
  state: GameState;
  ok: boolean;
  message: string;
  rewards?: { gold: number; pages: number; pills: number };
} {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) {
    return { state, ok: false, message: '未找到该随从。' };
  }
  if (unit.isHero) {
    return { state, ok: false, message: '主角不可遣散。' };
  }
  if (state.partyIds.includes(uid)) {
    return { state, ok: false, message: '该随从正在出战中，请先将其寄存回驿馆再遣散。' };
  }

  registerCodexUnit(state, unit.templateId);
  const returnedEq = returnUnitEquipmentToInventory(state, unit);
  const rewards = calcDismissRewards(unit);
  state.gold += rewards.gold;
  if (rewards.pages > 0) {
    state.inventory.wu_xue_can_ye = (state.inventory.wu_xue_can_ye ?? 0) + rewards.pages;
  }
  if (rewards.pills > 0) {
    state.inventory.xi_sui_dan = (state.inventory.xi_sui_dan ?? 0) + rewards.pills;
  }
  state.roster = state.roster.filter((u) => u.uid !== uid);
  state.updatedAt = Date.now();

  const parts = [`+${rewards.gold} 铜钱`];
  if (rewards.pages > 0) parts.push(`武学残页×${rewards.pages}`);
  if (rewards.pills > 0) parts.push(`洗髓丹×${rewards.pills}`);
  if (returnedEq > 0) parts.push(`退还装备×${returnedEq}`);
  return {
    state,
    ok: true,
    rewards,
    message: `已礼送【${unit.name}】归隐传功，获得 ${parts.join('、')}（图鉴永久保留）！`,
  };
}

/** 在驿馆为角色穿戴五槽位装备（武器/头饰/衣服/护腕/鞋子），原装备自动退回背包且保证件数严格守恒 */
export function equipItemOnUnit(
  prev: GameState,
  uid: string,
  itemId: string,
): { state: GameState; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, message: '未找到目标角色' };

  const ownedBefore = state.inventory[itemId] ?? 0;
  if (ownedBefore <= 0) return { state, message: '背包中暂无该装备' };

  const item = getItemDef(itemId);
  const slot = item.equipSlot;
  if (!slot) {
    return { state, message: '该物品不可穿戴' };
  }

  unit.equipment = unit.equipment ?? {};
  const previousEq = unit.equipment[slot];

  // 修复 #1：重复穿戴同款装备直接保持原状，绝不覆盖吞件
  if (previousEq === itemId) {
    return { state, message: `【${unit.name}】已穿戴【${item.name}】，无需重复穿戴。` };
  }

  // 先扣本次穿戴的新装备，再退还不同 ID 的旧装备，保证库存与身上件数严格守恒
  const nextCount = ownedBefore - 1;
  if (nextCount <= 0) {
    delete state.inventory[itemId];
  } else {
    state.inventory[itemId] = nextCount;
  }

  if (previousEq) {
    state.inventory[previousEq] = (state.inventory[previousEq] ?? 0) + 1;
  }

  unit.equipment[slot] = itemId;
  if (slot === 'weapon') unit.weaponId = itemId;
  if (slot === 'armor') unit.armorId = itemId;

  // 穿戴仅同步上限钳制，不凭空通过反复穿脱回血回气（驿馆自带免费休整）
  const stats = computeRosterUnitStats(unit);
  unit.hp = Math.min(unit.hp, stats.maxHp);
  unit.mp = Math.min(unit.mp, stats.maxMp);
  state.updatedAt = Date.now();
  return { state, message: `【${unit.name}】已装备【${item.name}】！` };
}

/** 卸下角色指定槽位的装备并退回背包 */
export function unequipSlotFromUnit(
  prev: GameState,
  uid: string,
  slot: EquipSlot,
): { state: GameState; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, message: '未找到目标角色' };

  unit.equipment = unit.equipment ?? {};
  const currentId = unit.equipment[slot];
  if (!currentId) {
    return { state, message: '该槽位尚未穿戴装备。' };
  }

  const item = getItemDef(currentId);
  delete unit.equipment[slot];
  if (slot === 'weapon') delete unit.weaponId;
  if (slot === 'armor') delete unit.armorId;
  state.inventory[currentId] = (state.inventory[currentId] ?? 0) + 1;

  const stats = computeRosterUnitStats(unit);
  unit.hp = Math.min(unit.hp, stats.maxHp);
  unit.mp = Math.min(unit.mp, stats.maxMp);
  state.updatedAt = Date.now();
  return { state, message: `已卸下【${item.name}】并放回行囊。` };
}

/**
 * 使用【洗髓丹】提升角色品质：
 * - 失败绝不掉品质！
 * - 每次失败积累洗髓灵气（保底祝福值），达到 100 时下次必定升品成功。
 */
export function refineUnitQuality(
  prev: GameState,
  uid: string,
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; upgraded: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) {
    return { state, ok: false, upgraded: false, message: '未找到目标角色' };
  }

  const meta = getQualityMeta(unit.quality);
  if (!meta.next) {
    return { state, ok: false, upgraded: false, message: `【${unit.name}】已达最高【神品】境界！` };
  }

  const ownedPills = state.inventory.xi_sui_dan ?? 0;
  if (ownedPills < meta.pillCost) {
    return {
      state,
      ok: false,
      upgraded: false,
      message: `【洗髓丹】不足！本次升品需要 ${meta.pillCost} 颗（当前 ${ownedPills} 颗）。`,
    };
  }

  state.inventory.xi_sui_dan = ownedPills - meta.pillCost;
  if (state.inventory.xi_sui_dan <= 0) {
    delete state.inventory.xi_sui_dan;
  }

  const currentLuck = unit.refinementLuck ?? 0;
  const guaranteed = currentLuck >= 100;
  const success = guaranteed || rng() <= meta.successRate;

  if (success) {
    const nextMeta = getQualityMeta(meta.next);
    unit.quality = meta.next;
    unit.refinementLuck = 0;
    const stats = computeRosterUnitStats(unit);
    unit.hp = stats.maxHp;
    unit.mp = stats.maxMp;
    state.questStats = state.questStats ?? {
      stageClearCounts: {},
      totalCaptures: 0,
      totalRefineUpgrades: 0,
    };
    state.questStats.totalRefineUpgrades += 1;
    state.updatedAt = Date.now();
    return {
      state,
      ok: true,
      upgraded: true,
      message: `★ 洗髓成功！【${unit.name}】蜕变为【${nextMeta.name}】（攻防血气 ${Math.round(nextMeta.statMultiplier * 100)}%，速度同步提升）！`,
    };
  }

  // 失败绝不掉品质，稳定积攒洗髓灵气保底
  const nextLuck = Math.min(100, currentLuck + meta.luckGainOnFail);
  unit.refinementLuck = nextLuck;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    upgraded: false,
    message:
      nextLuck >= 100
        ? `洗髓差之毫厘，品质无损！洗髓灵气已满 100%，下次洗髓必定成功！`
        : `洗髓未成，但【${unit.name}】品质无损，已积攒洗髓灵气至 ${nextLuck}%（满 100% 必成）。`,
  };
}

/** 在驿馆研习技能书：凡品~无双最多携带 3 个主动绝技，神品解锁第 4 槽；槽满时支持指定替换旧技能 */
export function learnSkillBook(
  prev: GameState,
  uid: string,
  itemId: string,
  replaceSkillId?: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到目标角色' };

  const count = state.inventory[itemId] ?? 0;
  if (count <= 0) return { state, ok: false, message: '背包中暂无该技能书' };

  const item = getItemDef(itemId);
  if (item.category !== 'skill_book' || !item.teachesSkillId) {
    return { state, ok: false, message: '该物品不是可研习的技能书' };
  }
  if (unit.skillIds.includes(item.teachesSkillId)) {
    return { state, ok: false, message: `【${unit.name}】已经掌握该技能，无需重复学习。` };
  }

  const activeSkills = unit.skillIds.filter((id) => id !== 'basic_attack');
  const maxSlots = getMaxActiveSkillSlots(unit.quality);

  const lockedSkills = getLockedSignatureSkills(unit);
  if (activeSkills.length >= maxSlots) {
    if (!replaceSkillId || replaceSkillId === 'basic_attack' || !unit.skillIds.includes(replaceSkillId)) {
      return {
        state,
        ok: false,
        message: `【${unit.name}】当前主动绝技已满 ${maxSlots} 槽（晋升【神品】可解锁第 4 槽，或先选择替换一个非本命技能）。`,
      };
    }
    if (lockedSkills.includes(replaceSkillId)) {
      const lockedName = getSkillDef(replaceSkillId).name;
      return {
        state,
        ok: false,
        message: `【${lockedName}】是 ${unit.name} 的本命专属绝技，不可被覆盖替换！`,
      };
    }
    const idx = unit.skillIds.indexOf(replaceSkillId);
    unit.skillIds.splice(idx, 1, item.teachesSkillId);
  } else {
    unit.skillIds.push(item.teachesSkillId);
  }

  // 保留该技能曾修习过的历史境界与熟练度，仅在从未练过时初始化为入门 0
  unit.skillMastery = unit.skillMastery ?? {};
  if (!unit.skillMastery[item.teachesSkillId]) {
    unit.skillMastery[item.teachesSkillId] = { tier: 1, proficiency: 0 };
  }
  state.inventory[itemId] = count - 1;
  if (state.inventory[itemId] <= 0) {
    delete state.inventory[itemId];
  }
  state.updatedAt = Date.now();
  return { state, ok: true, message: `【${unit.name}】研习 ${item.name} 成功！` };
}

/** 读取某角色指定技能的当前境界与熟练度（兜底初始化为入门 0 熟练） */
export function getUnitSkillMastery(unit: RosterUnit, skillId: string): SkillMasteryRecord {
  return unit.skillMastery?.[skillId] ?? { tier: 1, proficiency: 0 };
}

/** 使用【武学残页】或同名技能书为角色指定技能灌注熟练度 */
export function studySkillWithMaterial(
  prev: GameState,
  uid: string,
  skillId: string,
  materialItemId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到目标角色。' };
  if (!unit.skillIds.includes(skillId)) return { state, ok: false, message: '该角色未习得此技能。' };

  const skill = getSkillDef(skillId);
  if (skill.kind === 'basic') return { state, ok: false, message: '普通攻击无需提升境界。' };

  const record = getUnitSkillMastery(unit, skillId);
  const meta = getSkillMasteryMeta(record.tier);
  if (record.tier >= 4) {
    return { state, ok: false, message: `【${skill.name}】已达最高「化境」！` };
  }
  if (record.proficiency >= meta.nextProficiency) {
    return { state, ok: false, message: `熟练度已满，请直接点击【突破境界】！` };
  }

  const owned = state.inventory[materialItemId] ?? 0;
  if (owned <= 0) {
    return { state, ok: false, message: '所选研习材料数量不足。' };
  }

  const item = getItemDef(materialItemId);
  let gain = 0;
  if (materialItemId === 'wu_xue_can_ye') {
    gain = 25;
  } else if (item.category === 'skill_book' && item.teachesSkillId === skillId) {
    gain = 90;
  } else {
    return { state, ok: false, message: '仅可使用【武学残页】或同名技能书灌注熟练度。' };
  }

  state.inventory[materialItemId] = owned - 1;
  if (state.inventory[materialItemId] <= 0) delete state.inventory[materialItemId];

  unit.skillMastery = unit.skillMastery ?? {};
  const nextProf = Math.min(meta.nextProficiency, record.proficiency + gain);
  unit.skillMastery[skillId] = { tier: record.tier, proficiency: nextProf };
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: `【${skill.name}】熟练度 +${nextProf - record.proficiency}（当前 ${nextProf}/${meta.nextProficiency}）！`,
  };
}

/** 熟练度满后消耗铜钱与【武学残页】突破技能境界（入门 → 精通 → 大成 → 化境） */
export function breakthroughSkillTier(
  prev: GameState,
  uid: string,
  skillId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到目标角色。' };
  if (!unit.skillIds.includes(skillId)) return { state, ok: false, message: '该角色未习得此技能。' };

  const skill = getSkillDef(skillId);
  if (skill.kind === 'basic') return { state, ok: false, message: '普通攻击无法突破境界。' };

  const record = getUnitSkillMastery(unit, skillId);
  const meta = getSkillMasteryMeta(record.tier);
  if (record.tier >= 4) {
    return { state, ok: false, message: `【${skill.name}】已达最高「化境」！` };
  }
  if (record.proficiency < meta.nextProficiency) {
    return {
      state,
      ok: false,
      message: `熟练度尚缺（${record.proficiency}/${meta.nextProficiency}），可多在战斗中释放或用武学残页灌注！`,
    };
  }
  if (state.gold < meta.breakthroughGold) {
    return { state, ok: false, message: `铜钱不足！突破需 ${meta.breakthroughGold} 铜钱。` };
  }
  const ownedPages = state.inventory.wu_xue_can_ye ?? 0;
  if (ownedPages < meta.breakthroughPages) {
    return {
      state,
      ok: false,
      message: `【武学残页】不足！突破需 ${meta.breakthroughPages} 张（当前 ${ownedPages} 张）。`,
    };
  }

  state.gold -= meta.breakthroughGold;
  state.inventory.wu_xue_can_ye = ownedPages - meta.breakthroughPages;
  if (state.inventory.wu_xue_can_ye <= 0) delete state.inventory.wu_xue_can_ye;

  const nextTier = (record.tier + 1) as SkillMasteryTier;
  const nextMeta = getSkillMasteryMeta(nextTier);
  unit.skillMastery = unit.skillMastery ?? {};
  unit.skillMastery[skillId] = { tier: nextTier, proficiency: 0 };
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: `★ 突破成功！【${unit.name}】的《${skill.name}》晋升至【${nextMeta.name}】！`,
  };
}

/** 结算战斗胜利：同步血蓝/背包、发放铜钱与经验升级、累计技能熟练度、招降随从入麾并判定随机云游商人 */
export function applyBattleVictory(
  prev: GameState,
  stageId: string,
  reward: BattleReward,
  remainingInventory: Record<string, number>,
  survivingAllies: Array<{ uid: string; hp: number; mp: number }>,
  skillUsageCounts: Record<string, Record<string, number>> = {},
  rng: RngFn = () => Math.random(),
): {
  state: GameState;
  leveledUpNames: string[];
  firstClear: boolean;
  masteryNotes: string[];
  merchantNotice?: string;
  capturedWithTraits: Array<{
    templateId: string;
    name: string;
    level: number;
    innateTraitId?: string;
  }>;
  triggeredEncounterId?: string;
  yuanbaoGained: number;
} {
  const state = deepClone(prev);
  const stage = getStageDef(stageId);

  // 同步战斗中消耗后的背包
  state.inventory = {};
  for (const [id, qty] of Object.entries(remainingInventory)) {
    if (qty > 0) state.inventory[id] = qty;
  }

  state.gold += reward.gold;
  for (const drop of reward.items) {
    state.inventory[drop.itemId] = (state.inventory[drop.itemId] ?? 0) + drop.quantity;
  }

  // 同步血蓝、发放经验并累计实战技能熟练度
  const leveledUpNames: string[] = [];
  const masteryNotes: string[] = [];
  for (const uid of state.partyIds) {
    const unit = state.roster.find((u) => u.uid === uid);
    if (!unit) continue;
    const after = survivingAllies.find((a) => a.uid === uid);
    if (after) {
      unit.hp = Math.max(1, after.hp);
      unit.mp = Math.max(0, after.mp);
    }

    // 实战技能熟练度厚重增长（每次主动施放 +5，循序渐进更有武学修炼感）
    const usedMap = skillUsageCounts[uid];
    if (usedMap) {
      unit.skillMastery = unit.skillMastery ?? {};
      for (const [sid, times] of Object.entries(usedMap)) {
        if (times <= 0 || !unit.skillIds.includes(sid)) continue;
        const rec = getUnitSkillMastery(unit, sid);
        const meta = getSkillMasteryMeta(rec.tier);
        if (rec.tier >= 4 || rec.proficiency >= meta.nextProficiency) continue;
        const added = Math.min(meta.nextProficiency - rec.proficiency, times * 5);
        if (added > 0) {
          const nextProf = rec.proficiency + added;
          unit.skillMastery[sid] = { tier: rec.tier, proficiency: nextProf };
          if (nextProf >= meta.nextProficiency) {
            masteryNotes.push(`${unit.name}·${getSkillDef(sid).name}(可突破!)`);
          }
        }
      }
    }

    unit.exp += reward.exp;
    let leveled = false;
    while (unit.exp >= unit.maxExp) {
      unit.exp -= unit.maxExp;
      unit.level += 1;
      unit.maxExp = calcMaxExpForLevel(unit.level);
      const newStats = computeUnitStatsInGame(state, unit);
      unit.hp = newStats.maxHp;
      unit.mp = newStats.maxMp;
      leveled = true;
    }
    if (leveled) {
      leveledUpNames.push(`${unit.name} (Lv.${unit.level})`);
    }
  }

  // 将本场招降成功的敌将纳入随从名册（队伍有空位时自动上阵）并累计支线计数
  state.questStats = state.questStats ?? {
    stageClearCounts: {},
    totalCaptures: 0,
    totalRefineUpgrades: 0,
  };
  const capturedWithTraits: Array<{
    templateId: string;
    name: string;
    level: number;
    innateTraitId?: string;
  }> = [];
  let yuanbaoGained = 0;
  for (const cap of reward.capturedUnits) {
    const traitId = rollInnateTrait(rng);
    const follower = instantiateFollower(
      cap.templateId,
      cap.level,
      `于「${stage.name}」招降`,
      undefined,
      traitId,
    );
    state.roster.push(follower);
    if (registerCodexUnit(state, follower.templateId)) {
      yuanbaoGained += 40;
    }
    state.questStats.totalCaptures += 1;
    if (state.partyIds.length < MAX_PARTY_SIZE) {
      state.partyIds.push(follower.uid);
    }
    capturedWithTraits.push({
      templateId: cap.templateId,
      name: cap.name,
      level: cap.level,
      innateTraitId: traitId,
    });
  }

  state.questStats.stageClearCounts[stageId] =
    (state.questStats.stageClearCounts[stageId] ?? 0) + 1;

  const firstClear = !state.clearedStageIds.includes(stageId);
  if (firstClear) {
    state.clearedStageIds.push(stageId);
    const firstClearYuanbao = stage.isBossStage ? 100 : 30;
    state.yuanbao = (state.yuanbao ?? 0) + firstClearYuanbao;
    yuanbaoGained += firstClearYuanbao;
    // 修复 #5：首通剧情与通关进度一并持久化，防止结算/对话中途刷新永久丢失分支奖励
    if (stage.postStoryId) {
      state.pendingStoryId = stage.postStoryId;
    }
  }
  if (stageId === 'ch1_stage4_boss') {
    state.flags.chapterOneCleared = true;
    if (!state.titles.includes('黑风破阵者')) {
      state.titles.push('黑风破阵者');
    }
  } else if (stageId === 'xp_stage3_boss' && !state.titles.includes('小沛平乱')) {
    state.titles.push('小沛平乱');
  } else if (stageId === 'hl_stage3_boss' && !state.titles.includes('虎牢降龙')) {
    state.titles.push('虎牢降龙');
  } else if (stageId === 'xc_stage3_boss' && !state.titles.includes('许都破局者')) {
    state.titles.push('许都破局者');
  } else if (stageId === 'gd_stage3_boss' && !state.titles.includes('官渡破军')) {
    state.titles.push('官渡破军');
  } else if (stageId === 'cb_stage3_boss' && !state.titles.includes('赤壁借风')) {
    state.titles.push('赤壁借风');
  } else if (stageId === 'jx_stage3_boss' && !state.titles.includes('荆襄龙胆')) {
    state.titles.push('荆襄龙胆');
  } else if (stageId === 'wz_stage3_boss' && !state.titles.includes('五丈破星')) {
    state.titles.push('五丈破星');
  } else if (stageId === 'jt_stage3_boss' && !state.titles.includes('九天侠圣')) {
    state.titles.push('九天侠圣');
  }

  // 判定随机云游商人：已有游商则递减停留场次，无游商时有 38% 概率在已解锁城池刷出奇遇游商
  let merchantNotice: string | undefined;
  if (state.wanderingMerchant) {
    state.wanderingMerchant.remainingBattles -= 1;
    if (state.wanderingMerchant.remainingBattles <= 0) {
      merchantNotice = `云游商人【${state.wanderingMerchant.name}】已启程离开。`;
      state.wanderingMerchant = null;
    }
  } else if (rng() <= 0.38) {
    const unlockedRegions = REGIONS.filter((r) => isRegionUnlocked(state, r.id)).map((r) => r.id);
    const spawned = rollWanderingMerchant(unlockedRegions, rng);
    state.wanderingMerchant = spawned;
    merchantNotice = `✨ 奇遇！【${spawned.name}】现身【${getRegionDef(spawned.regionId).name}】，携打折珍宝停留 ${spawned.remainingBattles} 场战斗！`;
  }

  // 战后累积免费游历江湖次数（上限 3 次），无主线首通剧情时 35% 概率顺带触发随机江湖微奇遇
  state.encounterCharges = Math.min(3, (state.encounterCharges ?? 0) + 1);
  let triggeredEncounterId: string | undefined;
  if (!state.pendingStoryId && !state.pendingEncounterId && rng() <= 0.35) {
    const picked = pickRandomEncounter(state.recentEncounterIds ?? [], rng);
    state.pendingEncounterId = picked.id;
    triggeredEncounterId = picked.id;
  }

  state.updatedAt = Date.now();
  return {
    state,
    leveledUpNames,
    firstClear,
    masteryNotes,
    merchantNotice,
    capturedWithTraits,
    triggeredEncounterId,
    yuanbaoGained,
  };
}

/** 结算「过关斩将 · 爬塔」单层胜利：推进历史最高层数、累计经验与技能熟练度、每 5 层首通发放稀缺洗髓丹里程碑 */
export function applyTowerVictory(
  prev: GameState,
  floor: number,
  remainingInventory: Record<string, number>,
  survivingAllies: Array<{ uid: string; hp: number; mp: number }>,
  skillUsageCounts: Record<string, Record<string, number>> = {},
): {
  state: GameState;
  leveledUpNames: string[];
  masteryNotes: string[];
  milestoneItems: Array<{ itemId: string; quantity: number }>;
  gold: number;
  exp: number;
  yuanbaoGained: number;
} {
  const state = deepClone(prev);
  const floorDef = getTowerFloorDef(floor);

  state.inventory = {};
  for (const [id, qty] of Object.entries(remainingInventory)) {
    if (qty > 0) state.inventory[id] = qty;
  }

  state.gold += floorDef.rewardGold;
  const leveledUpNames: string[] = [];
  const masteryNotes: string[] = [];

  for (const uid of state.partyIds) {
    const unit = state.roster.find((u) => u.uid === uid);
    if (!unit) continue;
    const after = survivingAllies.find((a) => a.uid === uid);
    if (after) {
      unit.hp = Math.max(1, after.hp);
      unit.mp = Math.max(0, after.mp);
    }

    const usedMap = skillUsageCounts[uid];
    if (usedMap) {
      unit.skillMastery = unit.skillMastery ?? {};
      for (const [sid, times] of Object.entries(usedMap)) {
        if (times <= 0 || !unit.skillIds.includes(sid)) continue;
        const rec = getUnitSkillMastery(unit, sid);
        const meta = getSkillMasteryMeta(rec.tier);
        if (rec.tier >= 4 || rec.proficiency >= meta.nextProficiency) continue;
        const added = Math.min(meta.nextProficiency - rec.proficiency, times * 5);
        if (added > 0) {
          const nextProf = rec.proficiency + added;
          unit.skillMastery[sid] = { tier: rec.tier, proficiency: nextProf };
          if (nextProf >= meta.nextProficiency) {
            masteryNotes.push(`${unit.name}·${getSkillDef(sid).name}(可突破!)`);
          }
        }
      }
    }

    unit.exp += floorDef.rewardExp;
    let leveled = false;
    while (unit.exp >= unit.maxExp) {
      unit.exp -= unit.maxExp;
      unit.level += 1;
      unit.maxExp = calcMaxExpForLevel(unit.level);
      const newStats = computeUnitStatsInGame(state, unit);
      unit.hp = newStats.maxHp;
      unit.mp = newStats.maxMp;
      leveled = true;
    }
    if (leveled) {
      leveledUpNames.push(`${unit.name} (Lv.${unit.level})`);
    }
  }

  state.tower = state.tower ?? { highestFloor: 0, claimedMilestones: [] };
  if (floor > state.tower.highestFloor) {
    state.tower.highestFloor = floor;
  }

  const milestoneItems: Array<{ itemId: string; quantity: number }> = [];
  let yuanbaoGained = 0;
  if (
    floorDef.milestoneItems &&
    floorDef.milestoneItems.length > 0 &&
    !state.tower.claimedMilestones.includes(floor)
  ) {
    state.tower.claimedMilestones.push(floor);
    state.yuanbao = (state.yuanbao ?? 0) + 80;
    yuanbaoGained = 80;
    for (const reward of floorDef.milestoneItems) {
      state.inventory[reward.itemId] = (state.inventory[reward.itemId] ?? 0) + reward.quantity;
      milestoneItems.push({ ...reward });
    }
    if (floor >= 10 && !state.titles.includes('过关斩将')) {
      state.titles.push('过关斩将');
    }
  }

  state.updatedAt = Date.now();
  return {
    state,
    leveledUpNames,
    masteryNotes,
    milestoneItems,
    gold: floorDef.rewardGold,
    exp: floorDef.rewardExp,
    yuanbaoGained,
  };
}

/** 自动爬塔连战期间的累计战果汇总 */
export interface AutoTowerRunSummary {
  startFloor: number;
  lastClearedFloor: number;
  floorsCleared: number;
  gold: number;
  exp: number;
  items: Array<{ itemId: string; quantity: number }>;
  leveledUpNames: string[];
  masteryNotes: string[];
}

/** 将单层爬塔胜利战果合并进本次自动连爬的累计汇总中 */
export function accumulateAutoTowerRun(
  prev: AutoTowerRunSummary | null,
  floorResult: {
    floor: number;
    gold: number;
    exp: number;
    items: Array<{ itemId: string; quantity: number }>;
    leveledUpNames: string[];
    masteryNotes: string[];
  },
): AutoTowerRunSummary {
  const itemCounts = new Map<string, number>();
  for (const it of prev?.items ?? []) {
    itemCounts.set(it.itemId, (itemCounts.get(it.itemId) ?? 0) + it.quantity);
  }
  for (const it of floorResult.items) {
    if (it.quantity <= 0) continue;
    itemCounts.set(it.itemId, (itemCounts.get(it.itemId) ?? 0) + it.quantity);
  }

  // 同一角色连续升级时仅保留最新等级标签（如 "侠客 (Lv.7)"）
  const levelMap = new Map<string, string>();
  for (const label of [...(prev?.leveledUpNames ?? []), ...floorResult.leveledUpNames]) {
    const key = label.replace(/\s*\(Lv\.\d+\)$/, '');
    levelMap.set(key, label);
  }

  const masterySet = new Set<string>([
    ...(prev?.masteryNotes ?? []),
    ...floorResult.masteryNotes,
  ]);

  return {
    startFloor: prev ? prev.startFloor : floorResult.floor,
    lastClearedFloor: floorResult.floor,
    floorsCleared: (prev?.floorsCleared ?? 0) + 1,
    gold: (prev?.gold ?? 0) + floorResult.gold,
    exp: (prev?.exp ?? 0) + floorResult.exp,
    items: Array.from(itemCounts.entries()).map(([itemId, quantity]) => ({ itemId, quantity })),
    leveledUpNames: Array.from(levelMap.values()),
    masteryNotes: Array.from(masterySet),
  };
}

/** 集市刷新摊位 */
export function refreshMarket(prev: GameState): GameState {
  const state = deepClone(prev);
  state.marketRefreshCount += 1;
  state.marketListings = generateMarketListings(
    getItemPriceMap(),
    state.marketRefreshCount,
    !state.flags.scamMerchantExposed,
  );
  state.updatedAt = Date.now();
  return state;
}

/** 集市购买道具（附带防骗校验返回） */
export function purchaseMarketListing(
  prev: GameState,
  listingId: string,
): { state: GameState; ok: boolean; message: string; wasScam?: boolean } {
  const state = deepClone(prev);
  const listing = state.marketListings.find((l) => l.id === listingId);
  if (!listing || listing.sold || listing.exposed) {
    return { state, ok: false, message: '该摊位已售罄或已查封。' };
  }
  if (state.gold < listing.totalPrice) {
    return { state, ok: false, message: `铜钱不足！需要 ${listing.totalPrice} 铜钱。` };
  }

  const alert = evaluateListingFraud(listing);
  state.gold -= listing.totalPrice;
  state.inventory[listing.itemId] = (state.inventory[listing.itemId] ?? 0) + listing.quantity;
  listing.sold = true;
  state.updatedAt = Date.now();

  const item = getItemDef(listing.itemId);
  if (alert.level === 'danger') {
    return {
      state,
      ok: true,
      wasScam: true,
      message: `已购入【${item.name} × ${listing.quantity}】，你无视了防骗红警……心头略微一痛！`,
    };
  }
  return {
    state,
    ok: true,
    message: `成交！获得【${item.name} × ${listing.quantity}】（花费 ${listing.totalPrice} 铜钱）。`,
  };
}

/** 揭穿集市中的“黑心标题党摊主”青春治愈彩蛋 */
export function exposeScamMerchant(
  prev: GameState,
  listingId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const listing = state.marketListings.find((l) => l.id === listingId);
  if (!listing || !listing.isScamEasterEgg || listing.exposed) {
    return { state, ok: false, message: '该摊位并非待揭穿的黑心摊位。' };
  }

  listing.exposed = true;
  state.flags.scamMerchantExposed = true;
  state.gold += 150;
  state.inventory.zhong_ji_zhao_xiang_fu = (state.inventory.zhong_ji_zhao_xiang_fu ?? 0) + 1;
  if (!state.titles.includes('明察秋毫')) {
    state.titles.push('明察秋毫');
  }
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: '成功揭穿黑心摊主钱多宝！获得称号【明察秋毫】、赏银 150 铜钱与【玄光招降符×1】！',
  };
}

/** 查询当前已解锁的师父书信 */
export function getUnlockedMentorLetters(state: GameState): MentorLetter[] {
  return MENTOR_LETTERS.filter((letter) => {
    if (letter.id === 'letter_boss_guide') {
      return state.clearedStageIds.includes('ch1_stage2');
    }
    return true;
  });
}

/** 领取师父书信中的赠礼 */
export function claimMentorLetterGift(
  prev: GameState,
  letterId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  if (state.claimedLetterIds.includes(letterId)) {
    return { state, ok: false, message: '这封信的赠礼已经领过啦。' };
  }
  const letter = getUnlockedMentorLetters(state).find((l) => l.id === letterId);
  if (!letter) {
    return { state, ok: false, message: '尚未解锁该封书信。' };
  }

  state.claimedLetterIds.push(letterId);
  if (letter.giftGold) {
    state.gold += letter.giftGold;
  }
  for (const gift of letter.giftItems ?? []) {
    state.inventory[gift.itemId] = (state.inventory[gift.itemId] ?? 0) + gift.quantity;
  }
  state.updatedAt = Date.now();
  return { state, ok: true, message: `已收下飞鸽补给物资！` };
}

/** 序列化存档为可读 JSON（用于手动导出备份） */
export function exportSaveJson(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

/** 校验并导入存档 JSON（统一通过版本化迁移管道兼容全部历史版本存档） */
export function importSaveJson(raw: string): GameState {
  const parsed = JSON.parse(raw) as Partial<GameState>;
  return migrateSaveState(parsed);
}

/** 获取当前出战的随从实例列表 */
export function getActivePartyUnits(state: GameState): RosterUnit[] {
  return state.partyIds
    .map((id) => state.roster.find((u) => u.uid === id))
    .filter((u): u is RosterUnit => Boolean(u));
}

/** 判断指定大地图城池是否已解锁 */
export function isRegionUnlocked(state: GameState, regionId: RegionId): boolean {
  const region = getRegionDef(regionId);
  if (!region.unlockRequiresStageId) return true;
  return state.clearedStageIds.includes(region.unlockRequiresStageId);
}

/** 切换玩家当前所在的大地图城池（游历切城时亦有小概率偶遇随机云游商人） */
export function switchCurrentRegion(
  prev: GameState,
  regionId: RegionId,
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const region = getRegionDef(regionId);
  if (!isRegionUnlocked(state, regionId)) {
    const reqStage = region.unlockRequiresStageId
      ? getStageDef(region.unlockRequiresStageId).name
      : '前置关卡';
    return {
      state,
      ok: false,
      message: `需先攻破【${reqStage}】方可解锁前往【${region.name}】！`,
    };
  }
  const changed = state.currentRegionId !== regionId;
  state.currentRegionId = regionId;

  let extra = '';
  if (changed && !state.wanderingMerchant && rng() <= 0.28) {
    const spawned = rollWanderingMerchant([regionId], rng);
    state.wanderingMerchant = spawned;
    extra = ` 偶遇云游奇商【${spawned.name}】正在本城摆摊！`;
  }

  state.updatedAt = Date.now();
  return { state, ok: true, message: `已启程移师至【${region.name}】！${extra}` };
}

/** 从当前城池的常驻官方商铺（道具商/兵甲商）批量扫货 */
export function buyFromRegionShop(
  prev: GameState,
  itemId: string,
  quantity = 1,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const qty = Math.max(1, Math.floor(quantity));
  const regionId = state.currentRegionId ?? 'heifeng';
  const stock = REGION_SHOPS[regionId];
  const allowed =
    stock && (stock.generalItemIds.includes(itemId) || stock.armoryItemIds.includes(itemId));
  if (!allowed) {
    return { state, ok: false, message: '当前城池商铺暂无此货品。' };
  }

  const item = getItemDef(itemId);
  const totalCost = item.price * qty;
  if (state.gold < totalCost) {
    return { state, ok: false, message: `铜钱不足！购买 ×${qty} 需要 ${totalCost} 铜钱。` };
  }

  state.gold -= totalCost;
  state.inventory[itemId] = (state.inventory[itemId] ?? 0) + qty;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `在【${getRegionDef(regionId).name}】商铺购入【${item.name} ×${qty}】（花费 ${totalCost} 铜钱）。`,
  };
}

/** 向城池商铺出售行囊中的多余旧装备或道具换取铜钱（按参考价 50% 回收） */
export function sellInventoryItem(
  prev: GameState,
  itemId: string,
  quantity = 1,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const qty = Math.max(1, Math.floor(quantity));
  const owned = state.inventory[itemId] ?? 0;
  if (owned < qty) {
    return { state, ok: false, message: '行囊中该物品数量不足。' };
  }
  const item = getItemDef(itemId);
  const gain = getSellUnitPrice(itemId) * qty;
  state.inventory[itemId] = owned - qty;
  if (state.inventory[itemId] <= 0) delete state.inventory[itemId];
  state.gold += gain;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `已售出【${item.name} ×${qty}】，回笼 ${gain} 铜钱！`,
  };
}

/** 从限时现身的【随机云游商人】处抢购限量打折商品 */
export function buyFromWanderingMerchant(
  prev: GameState,
  offerId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const wm = state.wanderingMerchant;
  if (!wm) {
    return { state, ok: false, message: '当前暂无云游商人停留。' };
  }
  if (wm.regionId !== (state.currentRegionId ?? 'heifeng')) {
    return {
      state,
      ok: false,
      message: `【${wm.name}】目前在【${getRegionDef(wm.regionId).name}】，请先前往该城池扫货！`,
    };
  }
  const offer = wm.offers.find((o) => o.offerId === offerId);
  if (!offer || offer.stock <= 0) {
    return { state, ok: false, message: '该特惠珍宝已被抢购一空！' };
  }
  if (state.gold < offer.unitPrice) {
    return { state, ok: false, message: `铜钱不足！需要 ${offer.unitPrice} 铜钱。` };
  }

  const item = getItemDef(offer.itemId);
  state.gold -= offer.unitPrice;
  offer.stock -= 1;
  state.inventory[offer.itemId] = (state.inventory[offer.itemId] ?? 0) + 1;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `从【${wm.name}】处特惠扫货成功！获得【${item.name} ×1】（省下 ${offer.originalUnitPrice - offer.unitPrice} 铜）！`,
  };
}

/** 判断指定关卡是否已开放（跨四大城池线性解锁：上一关破关即开放下一关） */
export function isStageUnlocked(state: GameState, stageId: string): boolean {
  const idx = ALL_STAGES.findIndex((s) => s.id === stageId);
  if (idx <= 0) return idx === 0;
  const prevStage = ALL_STAGES[idx - 1];
  return state.clearedStageIds.includes(prevStage.id);
}

/** 计算某条支线任务的当前进度、达成状态与领取状态 */
export function getQuestProgress(
  state: GameState,
  quest: SideQuestDef,
): { current: number; target: number; ready: boolean; claimed: boolean } {
  const claimed = (state.completedQuestIds ?? []).includes(quest.id);
  const stats = state.questStats ?? {
    stageClearCounts: {},
    totalCaptures: 0,
    totalRefineUpgrades: 0,
  };

  let current = 0;
  switch (quest.goalType) {
    case 'clear_stage_count':
      current = quest.targetStageId ? (stats.stageClearCounts[quest.targetStageId] ?? 0) : 0;
      break;
    case 'clear_region_boss':
      current =
        quest.targetStageId && state.clearedStageIds.includes(quest.targetStageId) ? 1 : 0;
      break;
    case 'capture_count':
      current = stats.totalCaptures;
      break;
    case 'refine_count':
      current = stats.totalRefineUpgrades;
      break;
    case 'expose_scam':
      current = state.flags.scamMerchantExposed ? 1 : 0;
      break;
  }

  const clamped = Math.min(quest.targetCount, current);
  return {
    current: clamped,
    target: quest.targetCount,
    ready: !claimed && clamped >= quest.targetCount,
    claimed,
  };
}

/** 领取已完成支线任务的铜钱、道具与称号奖励 */
export function claimSideQuestReward(
  prev: GameState,
  questId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const quest = SIDE_QUESTS.find((q) => q.id === questId);
  if (!quest) {
    return { state, ok: false, message: '未找到该支线任务。' };
  }
  const prog = getQuestProgress(state, quest);
  if (prog.claimed) {
    return { state, ok: false, message: '该支线悬赏已领取过啦。' };
  }
  if (!prog.ready) {
    return {
      state,
      ok: false,
      message: `任务尚未完成（当前进度 ${prog.current}/${prog.target}）。`,
    };
  }

  state.completedQuestIds = state.completedQuestIds ?? [];
  state.completedQuestIds.push(quest.id);
  state.gold += quest.rewardGold;
  state.yuanbao = (state.yuanbao ?? 0) + 50;
  for (const reward of quest.rewardItems) {
    state.inventory[reward.itemId] = (state.inventory[reward.itemId] ?? 0) + reward.quantity;
  }
  if (quest.rewardTitle && !state.titles.includes(quest.rewardTitle)) {
    state.titles.push(quest.rewardTitle);
  }
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `支线【${quest.title}】悬赏已领！获 ${quest.rewardGold} 铜钱、50 元宝与丰厚物资！`,
  };
}

export function getListingsWithAlerts(
  listings: MarketListing[],
): Array<{ listing: MarketListing; alert: ReturnType<typeof evaluateListingFraud> }> {
  return listings.map((listing) => ({
    listing,
    alert: evaluateListingFraud(listing),
  }));
}

/** 主动在江湖页面游历触发一条随机微奇遇（优先消耗胜仗累积的免费次数，次数为 0 时可花 80 铜打听消息） */
export function triggerManualEncounter(
  prev: GameState,
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; encounterId?: string; message: string } {
  const state = deepClone(prev);
  if (state.pendingEncounterId && getEncounterDef(state.pendingEncounterId)) {
    return {
      state,
      ok: true,
      encounterId: state.pendingEncounterId,
      message: '你正好有一桩江湖奇遇尚未抉择！',
    };
  }

  const charges = state.encounterCharges ?? 0;
  const paidFee = charges > 0 ? 0 : 80;
  if (paidFee > 0 && state.gold < paidFee) {
    return {
      state,
      ok: false,
      message: '暂无免费游历机会，打听江湖消息需 80 铜钱（或打赢一场主线战免费获得 1 次机会）！',
    };
  }

  if (charges > 0) {
    state.encounterCharges = charges - 1;
  } else {
    state.gold -= paidFee;
  }

  const picked = pickRandomEncounter(state.recentEncounterIds ?? [], rng);
  state.pendingEncounterId = picked.id;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    encounterId: picked.id,
    message:
      paidFee > 0
        ? `打听江湖奇闻花费 ${paidFee} 铜，偶遇【${picked.title}】！`
        : `游历江湖，偶遇【${picked.title}】！`,
  };
}

/** 结算江湖微奇遇的抉择结果，发放铜钱、物资与三维声望并清空待处理奇遇标记 */
export function applyEncounterChoice(
  prev: GameState,
  encounterId: string,
  optionId: string,
  rng: RngFn = () => Math.random(),
): {
  state: GameState;
  ok: boolean;
  message: string;
  epilogue?: string;
  goldDelta?: number;
  items?: Array<{ itemId: string; quantity: number }>;
  reputationDelta?: Partial<GameState['reputation']>;
} {
  const state = deepClone(prev);
  const enc = getEncounterDef(encounterId);
  if (!enc) {
    return { state, ok: false, message: '未找到对应的江湖奇遇。' };
  }
  const opt = enc.options.find((o) => o.id === optionId);
  if (!opt) {
    return { state, ok: false, message: '无效的奇遇选项。' };
  }

  const cost = opt.costGold ?? 0;
  if (cost > 0 && state.gold < cost) {
    return { state, ok: false, message: `铜钱不足！该抉择需要 ${cost} 铜钱。` };
  }
  if (cost > 0) {
    state.gold -= cost;
  }

  const outcome = opt.resolve(rng);
  const netGold = (outcome.goldDelta ?? 0) - cost;
  if (outcome.goldDelta) {
    state.gold = Math.max(0, state.gold + outcome.goldDelta);
  }
  for (const it of outcome.items ?? []) {
    state.inventory[it.itemId] = (state.inventory[it.itemId] ?? 0) + it.quantity;
  }
  state.reputation = state.reputation ?? { benevolence: 0, prestige: 0, wisdom: 0 };
  if (outcome.reputationDelta) {
    state.reputation.benevolence += outcome.reputationDelta.benevolence ?? 0;
    state.reputation.prestige += outcome.reputationDelta.prestige ?? 0;
    state.reputation.wisdom += outcome.reputationDelta.wisdom ?? 0;
  }

  state.pendingEncounterId = null;
  state.recentEncounterIds = [...(state.recentEncounterIds ?? []), enc.id].slice(-6);
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: `奇遇【${enc.title}】已结算！`,
    epilogue: outcome.epilogue,
    goldDelta: netGold,
    items: outcome.items,
    reputationDelta: outcome.reputationDelta,
  };
}

/** 战败后支付元宝换取原地满血复活（每场限 2 次：第 1 次 30 元宝，第 2 次 60 元宝） */
export function spendYuanbaoForBattleRevive(
  prev: GameState,
  reviveCountSoFar: number,
): { state: GameState; ok: boolean; cost: number; message: string } {
  const state = deepClone(prev);
  if (reviveCountSoFar >= MAX_BATTLE_REVIVES) {
    return {
      state,
      ok: false,
      cost: 0,
      message: `本场战斗最多原地复活 ${MAX_BATTLE_REVIVES} 次，请先回驿馆休整强化后再战！`,
    };
  }
  const cost = getBattleReviveYuanbaoCost(reviveCountSoFar);
  const owned = state.yuanbao ?? 0;
  if (owned < cost) {
    return {
      state,
      ok: false,
      cost,
      message: `元宝不足！原地复活需要 ${cost} 元宝（当前持有 ${owned} 元宝）。`,
    };
  }
  state.yuanbao = owned - cost;
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    cost,
    message: `消耗 ${cost} 元宝，全队原地满血满气复活再战！`,
  };
}

/**
 * 易筋重洗先天特性（先扣费并返回预览新特性 ID，由玩家对比后选择替换或保留）：
 * 支持消耗 1 颗洗髓丹，或 20 元宝；重洗保底必出一条特性（且尽量避开与当前完全相同的 ID）。
 */
export function rollUnitInnateTraitPreview(
  prev: GameState,
  uid: string,
  payBy: 'pill' | 'yuanbao',
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; candidateTraitId?: string; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到指定角色。' };

  if (payBy === 'pill') {
    const owned = state.inventory.xi_sui_dan ?? 0;
    if (owned < 1) return { state, ok: false, message: '洗髓丹不足（需 1 颗洗髓丹）。' };
    if (owned === 1) delete state.inventory.xi_sui_dan;
    else state.inventory.xi_sui_dan = owned - 1;
  } else {
    const owned = state.yuanbao ?? 0;
    if (owned < 20) return { state, ok: false, message: '元宝不足（需 20 元宝）。' };
    state.yuanbao = owned - 20;
  }

  // 重洗必出特性（将 0.15~1.0 映射到 rollInnateTrait 保证 100% 有特性产出）
  let candidate: string | undefined;
  for (let i = 0; i < 6; i += 1) {
    const rolled = rollInnateTrait(() => 0.16 + rng() * 0.84);
    if (rolled && rolled !== unit.innateTraitId) {
      candidate = rolled;
      break;
    }
    if (rolled) candidate = rolled;
  }
  const traitDef = getInnateTraitDef(candidate);
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    candidateTraitId: candidate,
    message: `洗出新先天特性【${traitDef?.name ?? '未知'}】，可对比后决定是否替换！`,
  };
}

/** 确认将预览出的先天特性写入角色，并同步更新当前血气上限 */
export function confirmUnitInnateTrait(
  prev: GameState,
  uid: string,
  traitId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  const trait = getInnateTraitDef(traitId);
  if (!unit || !trait) return { state, ok: false, message: '无效的角色或先天特性。' };

  unit.innateTraitId = trait.id;
  const stats = computeUnitStatsInGame(state, unit);
  unit.hp = Math.min(stats.maxHp, unit.hp);
  unit.mp = Math.min(stats.maxMp, unit.mp);
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `【${unit.name}】已换上先天特性【${trait.name}】（${trait.summary}）！`,
  };
}

/** 强化角色指定装备槽位（+1~+10，每级让该槽位装备基础属性 +12%，+3 自动觉醒首条词条，换装永久继承） */
export function enhanceUnitEquipSlot(
  prev: GameState,
  uid: string,
  slot: EquipSlot,
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到指定角色。' };

  unit.slotEnhancements = unit.slotEnhancements ?? {};
  const cur = unit.slotEnhancements[slot] ?? { level: 0 };
  if (cur.level >= MAX_SLOT_ENHANCE_LEVEL) {
    return { state, ok: false, message: `该槽位已强化至满级 +${MAX_SLOT_ENHANCE_LEVEL}！` };
  }

  const cost = getSlotEnhanceCost(cur.level);
  if (state.gold < cost.gold) {
    return { state, ok: false, message: `铜钱不足！强化至 +${cur.level + 1} 需 ${cost.gold} 铜钱。` };
  }
  const ownedStones = state.inventory.xuan_tie_shi ?? 0;
  if (cost.stones > 0 && ownedStones < cost.stones) {
    return {
      state,
      ok: false,
      message: `玄铁精石不足！需 ${cost.stones} 颗（当前 ${ownedStones} 颗，商铺或抽奖可得）。`,
    };
  }

  state.gold -= cost.gold;
  if (cost.stones > 0) {
    const left = ownedStones - cost.stones;
    if (left <= 0) delete state.inventory.xuan_tie_shi;
    else state.inventory.xuan_tie_shi = left;
  }

  const nextLevel = cur.level + 1;
  let unlockedAffixName: string | null = null;
  let affixId = cur.affixId;
  if (nextLevel >= AFFIX_UNLOCK_ENHANCE_LEVEL && !affixId) {
    affixId = rollEquipAffix(rng);
    unlockedAffixName = getEquipAffixDef(affixId)?.name ?? null;
  }
  unit.slotEnhancements[slot] = { level: nextLevel, affixId };

  const afterStats = computeUnitStatsInGame(state, unit);
  unit.hp = Math.min(afterStats.maxHp, unit.hp);
  unit.mp = Math.min(afterStats.maxMp, unit.mp);
  state.updatedAt = Date.now();

  return {
    state,
    ok: true,
    message: `★ 强化成功！槽位晋升至 +${nextLevel}（装备属性 +${nextLevel * 12}%）${
      unlockedAffixName ? `，并免费觉醒词条【${unlockedAffixName}】` : ''
    }！`,
  };
}

/** 重洗装备槽位精炼词条（先扣费生成预览词条，玩家可对比后决定替换或保留） */
export function rollSlotAffixPreview(
  prev: GameState,
  uid: string,
  slot: EquipSlot,
  payBy: 'stone' | 'yuanbao',
  rng: RngFn = () => Math.random(),
): { state: GameState; ok: boolean; candidateAffixId?: string; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, ok: false, message: '未找到指定角色。' };

  const cur = unit.slotEnhancements?.[slot];
  if (!cur || cur.level < AFFIX_UNLOCK_ENHANCE_LEVEL) {
    return {
      state,
      ok: false,
      message: `需先将该槽位强化至 +${AFFIX_UNLOCK_ENHANCE_LEVEL} 解锁词条槽后再重洗！`,
    };
  }

  if (payBy === 'stone') {
    const ownedStones = state.inventory.xuan_tie_shi ?? 0;
    if (ownedStones < 2 || state.gold < 100) {
      return { state, ok: false, message: '材料不足（洗词条需 玄铁精石×2 + 100 铜钱）。' };
    }
    state.gold -= 100;
    const left = ownedStones - 2;
    if (left <= 0) delete state.inventory.xuan_tie_shi;
    else state.inventory.xuan_tie_shi = left;
  } else {
    const owned = state.yuanbao ?? 0;
    if (owned < 15) return { state, ok: false, message: '元宝不足（需 15 元宝）。' };
    state.yuanbao = owned - 15;
  }

  let candidate = rollEquipAffix(rng);
  for (let i = 0; i < 4 && candidate === cur.affixId; i += 1) {
    candidate = rollEquipAffix(rng);
  }
  const def = getEquipAffixDef(candidate);
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    candidateAffixId: candidate,
    message: `精炼出新词条【${def?.name ?? '未知'}】，可对比后决定是否替换！`,
  };
}

/** 确认替换指定装备槽位的精炼词条 */
export function confirmSlotAffix(
  prev: GameState,
  uid: string,
  slot: EquipSlot,
  affixId: string,
): { state: GameState; ok: boolean; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  const def = getEquipAffixDef(affixId);
  if (!unit || !def) return { state, ok: false, message: '无效的角色或精炼词条。' };

  unit.slotEnhancements = unit.slotEnhancements ?? {};
  const cur = unit.slotEnhancements[slot] ?? { level: AFFIX_UNLOCK_ENHANCE_LEVEL };
  unit.slotEnhancements[slot] = { level: cur.level, affixId: def.id };
  const afterStats = computeUnitStatsInGame(state, unit);
  unit.hp = Math.min(afterStats.maxHp, unit.hp);
  unit.mp = Math.min(afterStats.maxMp, unit.mp);
  state.updatedAt = Date.now();
  return {
    state,
    ok: true,
    message: `槽位已刻印精炼词条【${def.name}】（${def.summary}）！`,
  };
}

/**
 * 天命聚宝阁单抽 / 十连抽：
 * - 单抽 80 元宝，十连 720 元宝（9 折，十连必出至少 1 个紫/金极品）；
 * - 每满 30 抽硬保底 1 件金色天命大奖（神装 / 天命特性名将 / 洗髓丹×5）；
 * - 抽到的名将自动入名册并点亮图鉴，装备与材料自动入行囊。
 */
export function executeGachaPull(
  prev: GameState,
  count: 1 | 10,
  rng: RngFn = () => Math.random(),
): {
  state: GameState;
  ok: boolean;
  rewards: GachaRewardItem[];
  message: string;
} {
  const state = deepClone(prev);
  const heroLevel = Math.max(1, state.roster.find((u) => u.isHero)?.level ?? 1);
  if (heroLevel < GACHA_UNLOCK_LEVEL) {
    return {
      state,
      ok: false,
      rewards: [],
      message: `主角达到 Lv.${GACHA_UNLOCK_LEVEL} 才开放天命聚宝阁（当前 Lv.${heroLevel}）！`,
    };
  }

  const cost = count === 10 ? GACHA_TEN_COST : GACHA_SINGLE_COST;
  const owned = state.yuanbao ?? 0;
  if (owned < cost) {
    return {
      state,
      ok: false,
      rewards: [],
      message: `元宝不足！${count === 10 ? '十连抽' : '单抽'}需要 ${cost} 元宝（当前持有 ${owned} 元宝）。`,
    };
  }

  state.yuanbao = owned - cost;
  let pity = state.gachaPity ?? 0;
  const rewards: GachaRewardItem[] = [];
  let hasEpicOrBetterInTen = false;

  const pickArr = <T>(arr: T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];

  for (let i = 0; i < count; i += 1) {
    pity += 1;
    const isLastOfTen = count === 10 && i === count - 1;
    let tier: 'legendary' | 'epic' | 'rare';
    const roll = rng();

    if (pity >= GACHA_GOLD_PITY_THRESHOLD || roll < 0.08) {
      tier = 'legendary';
      pity = 0;
    } else if (roll < 0.32 || (isLastOfTen && !hasEpicOrBetterInTen)) {
      tier = 'epic';
    } else {
      tier = 'rare';
    }

    if (tier === 'legendary' || tier === 'epic') {
      hasEpicOrBetterInTen = true;
    }

    if (tier === 'legendary') {
      // 40% 出自带金色先天特性的天命名将，60% 出金品毕业神装或大量洗髓丹
      if (rng() < 0.4) {
        const tplId = pickArr(GACHA_LEGENDARY_UNITS);
        const traitId = rng() < 0.65 ? 'destiny_prodigy' : 'peerless_warlord';
        const follower = instantiateFollower(tplId, heroLevel, '天命聚宝阁招募', 'epic', traitId);
        state.roster.push(follower);
        registerCodexUnit(state, follower.templateId);
        if (state.partyIds.length < MAX_PARTY_SIZE) {
          state.partyIds.push(follower.uid);
        }
        rewards.push({
          kind: 'unit',
          rarity: 'legendary',
          label: follower.name,
          subLabel: `天命名将 · ${getInnateTraitDef(traitId)?.name ?? '奇才'}`,
          templateId: tplId,
          innateTraitId: traitId,
        });
      } else {
        const drop = pickArr(GACHA_LEGENDARY_ITEMS);
        const def = getItemDef(drop.itemId);
        state.inventory[drop.itemId] = (state.inventory[drop.itemId] ?? 0) + drop.quantity;
        rewards.push({
          kind: 'item',
          rarity: 'legendary',
          label: def.name,
          subLabel: drop.quantity > 1 ? `神品奇珍 ×${drop.quantity}` : '金品毕业神装',
          itemId: drop.itemId,
          quantity: drop.quantity,
        });
      }
    } else if (tier === 'epic') {
      if (rng() < 0.32) {
        const tplId = pickArr(GACHA_EPIC_UNITS);
        const traitId = rollInnateTrait(() => 0.62 + rng() * 0.38);
        const follower = instantiateFollower(tplId, heroLevel, '天命聚宝阁招募', 'rare', traitId);
        state.roster.push(follower);
        registerCodexUnit(state, follower.templateId);
        if (state.partyIds.length < MAX_PARTY_SIZE) {
          state.partyIds.push(follower.uid);
        }
        rewards.push({
          kind: 'unit',
          rarity: 'epic',
          label: follower.name,
          subLabel: `四方名将 · ${getInnateTraitDef(traitId)?.name ?? '良才'}`,
          templateId: tplId,
          innateTraitId: traitId,
        });
      } else {
        const drop = pickArr(GACHA_EPIC_ITEMS);
        const def = getItemDef(drop.itemId);
        state.inventory[drop.itemId] = (state.inventory[drop.itemId] ?? 0) + drop.quantity;
        rewards.push({
          kind: 'item',
          rarity: 'epic',
          label: def.name,
          subLabel: drop.quantity > 1 ? `珍稀物资 ×${drop.quantity}` : '紫品精装/秘卷',
          itemId: drop.itemId,
          quantity: drop.quantity,
        });
      }
    } else {
      if (rng() < 0.22) {
        const gold = 300 + Math.floor(rng() * 5) * 50;
        state.gold += gold;
        rewards.push({
          kind: 'gold',
          rarity: 'rare',
          label: `${gold} 铜钱`,
          subLabel: '聚宝钱袋',
          gold,
        });
      } else {
        const drop = pickArr(GACHA_RARE_DROPS);
        const def = getItemDef(drop.itemId);
        state.inventory[drop.itemId] = (state.inventory[drop.itemId] ?? 0) + drop.quantity;
        rewards.push({
          kind: 'item',
          rarity: 'rare',
          label: def.name,
          subLabel: `×${drop.quantity}`,
          itemId: drop.itemId,
          quantity: drop.quantity,
        });
      }
    }
  }

  state.gachaPity = pity;
  state.updatedAt = Date.now();
  const goldCount = rewards.filter((r) => r.rarity === 'legendary').length;
  return {
    state,
    ok: true,
    rewards,
    message:
      goldCount > 0
        ? `★ 鸿运金光！本次抽中 ${goldCount} 件金色天命大奖！`
        : `天命聚宝 ${count} 连抽完成，全部收获已入袋！`,
  };
}
