import { computeRosterUnitStats, type RngFn } from '../battle/engine.js';
import { HERO_CLASSES } from '../data/classes.js';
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
import { getUnitTemplate, UNIT_TEMPLATES } from '../data/units.js';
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
import { deepClone } from '../utils/clone.js';

export const SAVE_SCHEMA_VERSION = 3;
export const MAX_PARTY_SIZE = 4;

let uidCounter = 1;
function nextUid(prefix: string): string {
  uidCounter += 1;
  return `${prefix}_${Date.now()}_${uidCounter}`;
}

export function calcMaxExpForLevel(level: number): number {
  return 80 + (level - 1) * 65;
}

/** 规范化单个角色存档字段：向后兼容老存档，自动迁移 5 槽位装备与品质/洗髓灵气 */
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
  unit.skillMastery = unit.skillMastery && typeof unit.skillMastery === 'object' ? unit.skillMastery : {};
  for (const sid of unit.skillIds) {
    if (!unit.skillMastery[sid]) {
      unit.skillMastery[sid] = { tier: 1, proficiency: 0 };
    }
  }
  return unit;
}

/** 根据随从模板实例化一名可养成角色 */
export function instantiateFollower(
  templateId: string,
  level: number,
  originTag: string,
  qualityOverride?: QualityTier,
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
    partyIds: [heroUid],
    roster: [hero],
    inventory: {
      jin_chuang_yao: 4,
      chu_ji_zhao_xiang_fu: 3,
      huan_hun_san: 1,
      xi_sui_dan: 2,
      wu_xue_can_ye: 3,
      boots_swift_cloth: 1,
    },
    currentRegionId: 'heifeng',
    clearedStageIds: [],
    completedQuestIds: [],
    questStats: {
      stageClearCounts: {},
      totalCaptures: 0,
      totalRefineUpgrades: 0,
    },
    flags: {
      prologueCompleted: false,
      mentorAdopted: false,
      scamMerchantExposed: false,
      chapterOneCleared: false,
    },
    titles: ['初出茅庐'],
    claimedLetterIds: [],
    marketListings: generateMarketListings(getItemPriceMap(), 0, true),
    marketRefreshCount: 0,
  };
}

/** 序章拜师礼成：游侠师父赠送两名绿林盗贼随从并直接编入出战队列 */
export function completePrologueAndAdopt(prev: GameState): GameState {
  const state = deepClone(prev);
  if (state.flags.mentorAdopted) {
    state.flags.prologueCompleted = true;
    return state;
  }

  const thiefA = instantiateFollower('bandit_alpha', 1, '游侠师父赠予');
  const thiefB = instantiateFollower('bandit_beta', 1, '游侠师父赠予');

  state.roster.push(thiefA, thiefB);
  for (const follower of [thiefA, thiefB]) {
    if (state.partyIds.length < MAX_PARTY_SIZE) {
      state.partyIds.push(follower.uid);
    }
  }

  state.flags.prologueCompleted = true;
  state.flags.mentorAdopted = true;
  if (!state.titles.includes('游侠门徒')) {
    state.titles.push('游侠门徒');
  }
  state.updatedAt = Date.now();
  return state;
}

/** 驿馆免费休整：全员回复满血满蓝 */
export function restAtTavern(prev: GameState): GameState {
  const state = deepClone(prev);
  for (const unit of state.roster) {
    const stats = computeRosterUnitStats(unit);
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

/** 在驿馆为角色穿戴五槽位装备（武器/头饰/衣服/护腕/鞋子），原装备自动退回背包 */
export function equipItemOnUnit(
  prev: GameState,
  uid: string,
  itemId: string,
): { state: GameState; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, message: '未找到目标角色' };

  const count = state.inventory[itemId] ?? 0;
  if (count <= 0) return { state, message: '背包中暂无该装备' };

  const item = getItemDef(itemId);
  const slot = item.equipSlot;
  if (!slot) {
    return { state, message: '该物品不可穿戴' };
  }

  unit.equipment = unit.equipment ?? {};
  const previousEq = unit.equipment[slot];
  if (previousEq) {
    state.inventory[previousEq] = (state.inventory[previousEq] ?? 0) + 1;
  }

  unit.equipment[slot] = itemId;
  // 保持旧字段同步，便于兼容旧逻辑与导出检查
  if (slot === 'weapon') unit.weaponId = itemId;
  if (slot === 'armor') unit.armorId = itemId;

  state.inventory[itemId] = count - 1;
  if (state.inventory[itemId] <= 0) {
    delete state.inventory[itemId];
  }

  const stats = computeRosterUnitStats(unit);
  unit.hp = Math.min(stats.maxHp, unit.hp + (item.statBonus?.maxHp ?? 0));
  unit.mp = Math.min(stats.maxMp, unit.mp + (item.statBonus?.maxMp ?? 0));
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
      message: `★ 洗髓成功！【${unit.name}】蜕变为【${nextMeta.name}】（全局属性倍率 ${Math.round(nextMeta.statMultiplier * 100)}%）！`,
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

/** 在驿馆研习技能书，自由拓展角色策略组合 */
export function learnSkillBook(
  prev: GameState,
  uid: string,
  itemId: string,
): { state: GameState; message: string } {
  const state = deepClone(prev);
  const unit = state.roster.find((u) => u.uid === uid);
  if (!unit) return { state, message: '未找到目标角色' };

  const count = state.inventory[itemId] ?? 0;
  if (count <= 0) return { state, message: '背包中暂无该技能书' };

  const item = getItemDef(itemId);
  if (item.category !== 'skill_book' || !item.teachesSkillId) {
    return { state, message: '该物品不是可研习的技能书' };
  }
  if (unit.skillIds.includes(item.teachesSkillId)) {
    return { state, message: `【${unit.name}】已经掌握该技能，无需重复学习。` };
  }

  unit.skillIds.push(item.teachesSkillId);
  unit.skillMastery = unit.skillMastery ?? {};
  unit.skillMastery[item.teachesSkillId] = { tier: 1, proficiency: 0 };
  state.inventory[itemId] = count - 1;
  if (state.inventory[itemId] <= 0) {
    delete state.inventory[itemId];
  }
  state.updatedAt = Date.now();
  return { state, message: `【${unit.name}】研习 ${item.name} 成功！` };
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
    gain = 45;
  } else if (item.category === 'skill_book' && item.teachesSkillId === skillId) {
    gain = 120;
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

    // 实战技能熟练度自动增长（每次主动施放 +15）
    const usedMap = skillUsageCounts[uid];
    if (usedMap) {
      unit.skillMastery = unit.skillMastery ?? {};
      for (const [sid, times] of Object.entries(usedMap)) {
        if (times <= 0 || !unit.skillIds.includes(sid)) continue;
        const rec = getUnitSkillMastery(unit, sid);
        const meta = getSkillMasteryMeta(rec.tier);
        if (rec.tier >= 4 || rec.proficiency >= meta.nextProficiency) continue;
        const added = Math.min(meta.nextProficiency - rec.proficiency, times * 15);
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
      const newStats = computeRosterUnitStats(unit);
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
  for (const cap of reward.capturedUnits) {
    const follower = instantiateFollower(cap.templateId, cap.level, `于「${stage.name}」招降`);
    state.roster.push(follower);
    state.questStats.totalCaptures += 1;
    if (state.partyIds.length < MAX_PARTY_SIZE) {
      state.partyIds.push(follower.uid);
    }
  }

  state.questStats.stageClearCounts[stageId] =
    (state.questStats.stageClearCounts[stageId] ?? 0) + 1;

  const firstClear = !state.clearedStageIds.includes(stageId);
  if (firstClear) {
    state.clearedStageIds.push(stageId);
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
  } else if (stageId === 'xc_stage3_boss' && !state.titles.includes('玄女见礼')) {
    state.titles.push('玄女见礼');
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

  state.updatedAt = Date.now();
  return { state, leveledUpNames, firstClear, masteryNotes, merchantNotice };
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
  return { state, ok: true, message: `已收下师父赠礼！` };
}

/** 序列化存档为可读 JSON（用于手动导出备份） */
export function exportSaveJson(state: GameState): string {
  return JSON.stringify(state, null, 2);
}

/** 校验并导入存档 JSON（自动补齐缺省字段，防止旧存档结构变更导致渲染异常） */
export function importSaveJson(raw: string): GameState {
  const parsed = JSON.parse(raw) as Partial<GameState>;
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
  return {
    ...(parsed as GameState),
    version: SAVE_SCHEMA_VERSION,
    roster: parsed.roster.map((u) => normalizeRosterUnit(u)),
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
      totalCaptures:
        typeof incomingStats?.totalCaptures === 'number' ? incomingStats.totalCaptures : 0,
      totalRefineUpgrades:
        typeof incomingStats?.totalRefineUpgrades === 'number'
          ? incomingStats.totalRefineUpgrades
          : 0,
    },
    titles: Array.isArray(parsed.titles) ? parsed.titles : ['初出茅庐'],
    claimedLetterIds: Array.isArray(parsed.claimedLetterIds) ? parsed.claimedLetterIds : [],
    marketListings: Array.isArray(parsed.marketListings)
      ? parsed.marketListings
      : generateMarketListings(getItemPriceMap(), 0, true),
    marketRefreshCount: typeof parsed.marketRefreshCount === 'number' ? parsed.marketRefreshCount : 0,
    flags: {
      prologueCompleted: Boolean(parsed.flags?.prologueCompleted),
      mentorAdopted: Boolean(parsed.flags?.mentorAdopted),
      scamMerchantExposed: Boolean(parsed.flags?.scamMerchantExposed),
      chapterOneCleared: Boolean(parsed.flags?.chapterOneCleared),
    },
  };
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
    message: `支线【${quest.title}】悬赏已领！获 ${quest.rewardGold} 铜钱与丰厚物资！`,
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
