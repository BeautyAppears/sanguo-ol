import { computeActivePartyBonds } from '../data/bonds.js';
import { getItemDef, ITEMS } from '../data/items.js';
import { getEffectiveSkillDef, getSkillMasteryMeta } from '../data/mastery.js';
import { getSkillDef } from '../data/skills.js';
import { getStageDef } from '../data/stages.js';
import { getUnitPassiveTalent, isPassiveTalentUnlocked } from '../data/talents.js';
import { getTowerFloorDef } from '../data/tower.js';
import { getInnateTraitDef } from '../data/traits.js';
import { getUnitTemplate } from '../data/units.js';
import { runStatPipeline, type StatPipelineContext } from '../systems/statPipeline.js';
import { deepClone } from '../utils/clone.js';
import type {
  BaseStats,
  BattleCommand,
  BattleEvent,
  BattleModeConfig,
  BattleReward,
  BattleState,
  BattleUnit,
  ItemDef,
  PlayerReputation,
  RosterUnit,
  SkillDef,
  SkillMasteryTier,
  StageEnemySpawn,
  StatusType,
} from '../types/index.js';

export type RngFn = () => number;

const defaultRng: RngFn = () => Math.random();

/** 统一走可插拔属性修饰器管线（基础成长 × 品质 → 同名升星 → 五槽装备 → 无双被动 → 阵营/名将羁绊 & 图鉴） */
export function computeRosterUnitStats(unit: RosterUnit, ctx?: StatPipelineContext): BaseStats {
  return runStatPipeline(unit, [], ctx);
}

function getActiveUnitTalent(unit: BattleUnit) {
  if (!isPassiveTalentUnlocked(unit.quality)) return null;
  return getUnitPassiveTalent(unit.templateId, unit.heroClassId);
}

function computeTemplateStats(templateId: string, level: number): BaseStats {
  const tpl = getUnitTemplate(templateId);
  const levelOffset = Math.max(0, level - 1);
  // 中后期敌方护卫/精英（Lv.8+）引入平滑战阵体魄加成，缩小与 BOSS 的血量断层，同时 100% 保持第一章 Lv.1~7 数值锁死
  const highLvl = Math.max(0, level - 7);
  const nonBossHpMul = !tpl.isBoss && highLvl > 0 ? 1 + Math.min(1.9, highLvl * 0.068) : 1;
  const nonBossDefMul = !tpl.isBoss && highLvl > 0 ? 1 + Math.min(0.6, highLvl * 0.022) : 1;
  // 中后期主线 BOSS（Lv.15+）补足合理速度曲线，防止低十余级靠单件金鞋无脑全队超速逃课
  const bossSpdBonus = tpl.isBoss && level >= 15 ? Math.round((level - 14) * 1.15) : 0;

  return {
    maxHp: Math.round((tpl.baseStats.maxHp + tpl.growthPerLevel.maxHp * levelOffset) * nonBossHpMul),
    maxMp: tpl.baseStats.maxMp + tpl.growthPerLevel.maxMp * levelOffset,
    atk: tpl.baseStats.atk + tpl.growthPerLevel.atk * levelOffset,
    def: Math.round((tpl.baseStats.def + tpl.growthPerLevel.def * levelOffset) * nonBossDefMul),
    spd: tpl.baseStats.spd + tpl.growthPerLevel.spd * levelOffset + bossSpdBonus,
  };
}

function cloneBattleState(state: BattleState): BattleState {
  return deepClone(state);
}

function hasStatus(unit: BattleUnit, type: StatusType): boolean {
  return unit.statuses.some((s) => s.type === type && s.remainingTurns > 0);
}

function getEffectiveAtk(unit: BattleUnit): number {
  return hasStatus(unit, 'attackUp') ? Math.round(unit.atk * 1.25) : unit.atk;
}

function addLog(state: BattleState, events: BattleEvent[], text: string): void {
  state.logs.push(text);
  if (state.logs.length > 80) {
    state.logs = state.logs.slice(-80);
  }
  events.push({ type: 'log', text });
}

function applyOrRefreshStatus(
  target: BattleUnit,
  type: StatusType,
  duration: number,
  value?: number,
  sourceId?: string,
  freshThisTurn = false,
): void {
  const existing = target.statuses.find((s) => s.type === type);
  if (existing) {
    existing.remainingTurns = Math.max(existing.remainingTurns, duration);
    if (value !== undefined) {
      existing.value = Math.max(existing.value ?? 0, value);
    }
    if (freshThisTurn) {
      existing.freshThisTurn = true;
    }
  } else {
    target.statuses.push({ type, remainingTurns: duration, value, sourceId, freshThisTurn });
  }
}

function absorbWithShield(target: BattleUnit, incoming: number): number {
  const shield = target.statuses.find((s) => s.type === 'shield' && (s.value ?? 0) > 0);
  if (!shield || !shield.value) return incoming;
  const absorbed = Math.min(shield.value, incoming);
  shield.value -= absorbed;
  if (shield.value <= 0) {
    target.statuses = target.statuses.filter((s) => s !== shield);
  }
  return incoming - absorbed;
}

function buildTurnOrder(units: BattleUnit[]): string[] {
  return units
    .filter((u) => u.alive)
    .sort((a, b) => {
      if (b.spd !== a.spd) return b.spd - a.spd;
      // 同速度我方优先，提升策略回合制操作手感
      if (a.side !== b.side) return a.side === 'ally' ? -1 : 1;
      return a.slotIndex - b.slotIndex;
    })
    .map((u) => u.uid);
}

/** 计算对指定敌方目标的实时招降成功率（0.08 ~ 0.95） */
export function calculateCaptureChance(target: BattleUnit, talismanItemId?: string): number {
  if (!target.alive || target.side !== 'enemy' || !target.capturable || target.isBoss) {
    return 0;
  }
  const missingHpRatio = Math.max(0, Math.min(1, 1 - target.hp / target.maxHp));
  const controlBonus =
    hasStatus(target, 'stun') ||
    hasStatus(target, 'silence') ||
    hasStatus(target, 'imprison') ||
    hasStatus(target, 'burn')
      ? 0.16
      : 0;
  const talismanBonus = talismanItemId ? (ITEMS[talismanItemId]?.captureBonus ?? 0) : 0;
  const raw = target.captureBaseRate + missingHpRatio * 0.42 + controlBonus + talismanBonus;
  return Math.max(0.08, Math.min(0.95, Math.round(raw * 100) / 100));
}

function checkBattleOutcome(state: BattleState, events: BattleEvent[], rng: RngFn): boolean {
  const alliesAlive = state.units.some((u) => u.side === 'ally' && u.alive);
  const enemiesAlive = state.units.some((u) => u.side === 'enemy' && u.alive);

  if (!enemiesAlive) {
    state.phase = 'victory';
    state.activeUnitId = null;

    let reward: BattleReward;
    if (state.mode === 'tower' && state.towerFloor) {
      const floorDef = getTowerFloorDef(state.towerFloor);
      reward = {
        gold: floorDef.rewardGold,
        exp: floorDef.rewardExp,
        items: [],
        capturedUnits: [],
      };
    } else if (state.mode === 'pvp') {
      reward = { gold: 120, exp: 80, items: [], capturedUnits: [] };
    } else {
      const stage = getStageDef(state.stageId);
      const items: Array<{ itemId: string; quantity: number }> = [];
      for (const drop of stage.dropItems ?? []) {
        if (rng() <= drop.chance) {
          items.push({ itemId: drop.itemId, quantity: drop.quantity });
        }
      }
      reward = {
        gold: stage.rewardGold,
        exp: stage.rewardExp,
        items,
        capturedUnits: state.capturedTemplates.map((c) => ({ ...c })),
      };
    }

    state.reward = reward;
    addLog(state, events, `大获全胜！获得 ${reward.gold} 铜钱、${reward.exp} 经验。`);
    events.push({ type: 'battle_end', outcome: 'victory', reward });
    return true;
  }

  if (!alliesAlive) {
    state.phase = 'defeat';
    state.activeUnitId = null;
    addLog(state, events, '全军惜败……回驿馆休整并调整控场与回血阵容再战吧！');
    events.push({ type: 'battle_end', outcome: 'defeat' });
    return true;
  }

  return false;
}

/** 推进至下一个可执行操作的存活单位（处理回合切换、灼烧结算与眩晕/画地成牢跳过） */
function advanceToNextActor(state: BattleState, events: BattleEvent[], rng: RngFn): void {
  let guard = 0;
  while (guard < 40) {
    guard += 1;
    if (checkBattleOutcome(state, events, rng)) {
      return;
    }

    if (state.turnCursor >= state.turnOrder.length) {
      state.round += 1;
      state.turnOrder = buildTurnOrder(state.units);
      state.turnCursor = 0;
      events.push({ type: 'round_start', round: state.round });
      addLog(state, events, `—— 第 ${state.round} 回合 ——`);
    }

    const nextUid = state.turnOrder[state.turnCursor];
    state.turnCursor += 1;
    const actor = state.units.find((u) => u.uid === nextUid);
    if (!actor || !actor.alive) {
      continue;
    }

    // 冷却时间递减
    for (const skillId of Object.keys(actor.cooldowns)) {
      if (actor.cooldowns[skillId] > 0) {
        actor.cooldowns[skillId] -= 1;
      }
    }

    // 结算回合开始时的灼烧持续伤害（修复 #14：触发当即扣减 1 次持续次数，致死后复活绝不额外多扣）
    const burn = actor.statuses.find((s) => s.type === 'burn' && s.remainingTurns > 0);
    if (burn) {
      const burnDmg = Math.max(8, Math.round(burn.value ?? actor.maxHp * 0.08));
      burn.remainingTurns -= 1;
      if (burn.remainingTurns <= 0) {
        actor.statuses = actor.statuses.filter((s) => s !== burn);
      }
      actor.hp = Math.max(0, actor.hp - burnDmg);
      const killed = actor.hp <= 0;
      if (killed) {
        actor.alive = false;
      }
      events.push({ type: 'status_tick', targetId: actor.uid, status: 'burn', amount: burnDmg, killed });
      addLog(state, events, `${actor.name} 受到【灼烧】持续伤害 ${burnDmg} 点${killed ? '，倒地阵亡！' : '。'}`);
      if (killed) {
        if (checkBattleOutcome(state, events, rng)) return;
        continue;
      }
    }

    // 检查硬控：眩晕或画地成牢会直接跳过本回合行动
    const isImprisoned = hasStatus(actor, 'imprison');
    const isStunned = hasStatus(actor, 'stun');
    if (isImprisoned || isStunned) {
      const reason = isImprisoned ? 'imprison' : 'stun';
      const msg = isImprisoned
        ? `${actor.name} 身陷【画地成牢】，无法动弹！`
        : `${actor.name} 陷入【眩晕】，跳过本回合！`;
      tickStatusesOnTurnEnd(actor);
      events.push({ type: 'turn_skipped', actorId: actor.uid, reason, message: msg });
      addLog(state, events, msg);
      continue;
    }

    // 先天特性回合开始回气（如【生生不息】【百战无双】）
    if (actor.side === 'ally' && actor.innateTraitId && actor.mp < actor.maxMp) {
      const trait = getInnateTraitDef(actor.innateTraitId);
      if (trait?.mpRegenPerTurn) {
        const beforeMp = actor.mp;
        actor.mp = Math.min(actor.maxMp, actor.mp + trait.mpRegenPerTurn);
        const gained = actor.mp - beforeMp;
        if (gained > 0) {
          addLog(state, events, `【${actor.name}】触发先天特性「${trait.name}」，真气回复 +${gained}！`);
        }
      }
    }

    state.activeUnitId = actor.uid;
    state.phase = actor.side === 'ally' ? 'player_input' : 'enemy_turn';
    events.push({ type: 'turn_start', actorId: actor.uid, actorName: actor.name, side: actor.side });
    return;
  }
}

function tickStatusesOnTurnEnd(unit: BattleUnit): void {
  for (const status of unit.statuses) {
    // 灼烧已在回合开始结算时消耗过持续次数，此处不重复扣减
    if (status.type === 'burn') {
      continue;
    }
    // 修复 #7：本回合行动新施加给自身的增益（如防御护盾、铁壁护心）不在同回合立刻被扣减
    if (status.freshThisTurn) {
      status.freshThisTurn = false;
      continue;
    }
    status.remainingTurns -= 1;
  }
  unit.statuses = unit.statuses.filter((s) => s.remainingTurns > 0);
}

/**
 * 通用战斗构造器（底层底座）：
 * 将回合制战斗彻底与主线关卡解耦，统一支撑「主线关卡」「过关斩将爬塔」「演武 PK」三种模式。
 */
export function createBattleFromRoster(
  partyUnits: RosterUnit[],
  enemySpawns: StageEnemySpawn[],
  inventory: Record<string, number>,
  config: BattleModeConfig,
  rng: RngFn = defaultRng,
  unlockedCodexIds?: string[],
  reputation?: PlayerReputation,
): { state: BattleState; events: BattleEvent[] } {
  const activeParty = partyUnits.slice(0, 4);
  const statCtx: StatPipelineContext = { partyUnits: activeParty, unlockedCodexIds, reputation };
  const allies: BattleUnit[] = activeParty.map((ru, index) => {
    const stats = computeRosterUnitStats(ru, statCtx);
    const hp = Math.max(1, Math.min(stats.maxHp, ru.hp > 0 ? ru.hp : stats.maxHp));
    const mp = Math.max(0, Math.min(stats.maxMp, ru.mp));
    return {
      uid: ru.uid,
      templateId: ru.templateId,
      name: ru.name,
      title: ru.title,
      faction: ru.faction,
      quality: ru.quality ?? 'common',
      innateTraitId: ru.innateTraitId,
      side: 'ally',
      slotIndex: index,
      isHero: ru.isHero,
      heroClassId: ru.heroClassId,
      isBoss: false,
      isElite: false,
      capturable: false,
      captureBaseRate: 0,
      level: ru.level,
      hp,
      maxHp: stats.maxHp,
      mp,
      maxMp: stats.maxMp,
      atk: stats.atk,
      def: stats.def,
      spd: stats.spd,
      alive: true,
      skillIds: [...ru.skillIds],
      skillMastery: Object.fromEntries(
        ru.skillIds.map((sid) => [sid, (ru.skillMastery?.[sid]?.tier ?? 1) as SkillMasteryTier]),
      ),
      cooldowns: {},
      statuses: [],
      controlResilience: 0,
      bossTurnCount: 0,
      appearance: { ...ru.appearance },
    };
  });

  const enemies: BattleUnit[] = enemySpawns.map((spawn, index) => {
    const tpl = getUnitTemplate(spawn.templateId);
    const stats = computeTemplateStats(spawn.templateId, spawn.level);
    return {
      uid: `enemy_${index}_${spawn.templateId}`,
      templateId: tpl.id,
      name: tpl.name,
      title: tpl.title,
      faction: tpl.faction,
      quality: tpl.defaultQuality ?? 'common',
      side: 'enemy',
      slotIndex: index,
      isHero: false,
      isBoss: Boolean(tpl.isBoss),
      isElite: Boolean(tpl.isElite),
      capturable: config.allowCapture ? tpl.capturable : false,
      captureBaseRate: tpl.captureBaseRate ?? 0.45,
      level: spawn.level,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      mp: stats.maxMp,
      maxMp: stats.maxMp,
      atk: stats.atk,
      def: stats.def,
      spd: stats.spd,
      alive: true,
      skillIds: [...tpl.skillIds],
      cooldowns: {},
      statuses: [],
      controlResilience: 0,
      bossTurnCount: 0,
      bossChargeSkills: tpl.bossChargeSkills ? deepClone(tpl.bossChargeSkills) : undefined,
      appearance: { ...tpl.appearance },
    };
  });

  const units = [...allies, ...enemies];
  const state: BattleState = {
    battleId: `battle_${Date.now()}_${config.stageId}`,
    mode: config.mode,
    allowCapture: config.allowCapture,
    allowItems: config.allowItems,
    towerFloor: config.towerFloor,
    stageId: config.stageId,
    stageName: config.battleTitle,
    round: 1,
    phase: 'player_input',
    turnOrder: buildTurnOrder(units),
    turnCursor: 0,
    activeUnitId: null,
    units,
    inventory: { ...inventory },
    logs: [],
    capturedTemplates: [],
    skillUsageCounts: {},
  };

  const events: BattleEvent[] = [{ type: 'round_start', round: 1 }];
  addLog(state, events, `【${config.battleTitle}】开战！敌阵已列，请运筹帷幄！`);
  const activeBonds = computeActivePartyBonds(activeParty).bonds;
  if (activeBonds.length > 0) {
    addLog(
      state,
      events,
      `★ 阵型羁绊生效：${activeBonds.map((b) => `【${b.name}】`).join(' ')}！`,
    );
  }
  advanceToNextActor(state, events, rng);
  return { state, events };
}

/** 创建一场主线/野外关卡回合制战斗 */
export function createBattle(
  partyUnits: RosterUnit[],
  stageId: string,
  inventory: Record<string, number>,
  rng: RngFn = defaultRng,
  unlockedCodexIds?: string[],
  reputation?: PlayerReputation,
): { state: BattleState; events: BattleEvent[] } {
  const stage = getStageDef(stageId);
  return createBattleFromRoster(
    partyUnits,
    stage.enemies,
    inventory,
    {
      mode: 'stage',
      battleTitle: stage.name,
      stageId: stage.id,
      allowCapture: true,
      allowItems: true,
    },
    rng,
    unlockedCodexIds,
    reputation,
  );
}

/** 创建一场「过关斩将 · 爬塔」试炼战斗（禁招降，专注阵容策略验证） */
export function createTowerBattle(
  partyUnits: RosterUnit[],
  floor: number,
  inventory: Record<string, number>,
  rng: RngFn = defaultRng,
  unlockedCodexIds?: string[],
  reputation?: PlayerReputation,
): { state: BattleState; events: BattleEvent[] } {
  const floorDef = getTowerFloorDef(floor);
  return createBattleFromRoster(
    partyUnits,
    floorDef.enemies,
    inventory,
    {
      mode: 'tower',
      battleTitle: `过关斩将 · ${floorDef.title}`,
      stageId: `tower_floor_${floorDef.floor}`,
      allowCapture: false,
      allowItems: true,
      towerFloor: floorDef.floor,
    },
    rng,
    unlockedCodexIds,
    reputation,
  );
}

function resolveSkillTargets(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDef,
  explicitTargetId?: string,
): BattleUnit[] {
  const enemies = state.units.filter((u) => u.side !== actor.side && u.alive);
  const allies = state.units.filter((u) => u.side === actor.side && u.alive);

  switch (skill.targetType) {
    case 'self':
      return [actor];
    case 'all_enemies':
      return enemies;
    case 'all_allies':
      return allies;
    case 'single_enemy': {
      if (explicitTargetId === undefined) return enemies.slice(0, 1);
      const picked = enemies.find((u) => u.uid === explicitTargetId);
      if (!picked) throw new Error('目标无效，请重新选择存活的敌人');
      return [picked];
    }
    case 'single_ally': {
      if (explicitTargetId !== undefined) {
        const picked = allies.find((u) => u.uid === explicitTargetId);
        if (!picked) throw new Error('目标无效，请重新选择存活的友军');
        return [picked];
      }
      // 未指定时优先治疗血量比例最低的友军
      const lowest = [...allies].sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      return lowest ? [lowest] : [actor];
    }
  }
}

function performSkill(
  state: BattleState,
  actor: BattleUnit,
  skill: SkillDef,
  targetId: string | undefined,
  events: BattleEvent[],
  rng: RngFn,
): void {
  const targets = resolveSkillTargets(state, actor, skill, targetId);
  if (targets.length === 0) return;

  if (actor.mp < skill.mpCost) {
    // AI 或兜底时降级为普攻
    performSkill(state, actor, getSkillDef('basic_attack'), targetId, events, rng);
    return;
  }

  actor.mp -= skill.mpCost;
  if (skill.bonusMpRestore && skill.bonusMpRestore > 0) {
    actor.mp = Math.min(actor.maxMp, actor.mp + skill.bonusMpRestore);
  }
  if (skill.cooldown > 0) {
    actor.cooldowns[skill.id] = skill.cooldown + 1;
  }

  // 记录我方主动技能实战释放次数，战后自动积累技能熟练度
  if (actor.side === 'ally' && skill.kind !== 'basic') {
    state.skillUsageCounts = state.skillUsageCounts ?? {};
    const perUnit = state.skillUsageCounts[actor.uid] ?? {};
    perUnit[skill.id] = (perUnit[skill.id] ?? 0) + 1;
    state.skillUsageCounts[actor.uid] = perUnit;
  }

  const tier = actor.skillMastery?.[skill.id] ?? 1;
  const displaySkillName =
    actor.side === 'ally' && skill.kind !== 'basic' && tier >= 2
      ? `${skill.name}·${getSkillMasteryMeta(tier).name}`
      : skill.name;

  events.push({
    type: 'skill_cast',
    actorId: actor.uid,
    skillId: skill.id,
    skillName: displaySkillName,
    vfx: skill.vfx,
    targetIds: targets.map((t) => t.uid),
  });
  addLog(state, events, `${actor.name} 施展【${displaySkillName}】！`);

  const actorTalent = actor.side === 'ally' ? getActiveUnitTalent(actor) : null;

  // 舍命一击自损生命结算（受无双天赋「破釜沉舟」减免，且保底留 1 点血）
  if (skill.selfMaxHpCostPercent && skill.selfMaxHpCostPercent > 0) {
    const costPercent = Math.max(
      0.1,
      skill.selfMaxHpCostPercent - (actorTalent?.sacrificeSelfCostReduce ?? 0),
    );
    const rawSelfCost = Math.max(1, Math.round(actor.maxHp * costPercent));
    const actualSelfCost = Math.min(Math.max(0, actor.hp - 1), rawSelfCost);
    if (actualSelfCost > 0) {
      actor.hp -= actualSelfCost;
      events.push({
        type: 'self_damage',
        actorId: actor.uid,
        amount: actualSelfCost,
        reason: skill.name,
      });
      addLog(state, events, `${actor.name} 以命换命，自身消耗 ${actualSelfCost} 点生命！`);
    }
  }

  const effectiveAtk = getEffectiveAtk(actor);

  // 治疗 / 护盾增益类技能（无双天赋「妙手回春」可将溢出治疗转为护盾）
  if (skill.kind === 'heal') {
    for (const target of targets) {
      const isSelfTarget = target.uid === actor.uid;
      if (skill.power > 0) {
        const healAmt = Math.max(15, Math.round(effectiveAtk * skill.power * (0.95 + rng() * 0.1)));
        const before = target.hp;
        target.hp = Math.min(target.maxHp, target.hp + healAmt);
        const actualHeal = target.hp - before;
        const overflow = Math.max(0, healAmt - actualHeal);
        // 修复 #26：如实汇报真实恢复量，满血时不虚报理论治疗量
        if (actualHeal > 0) {
          events.push({ type: 'heal', actorId: actor.uid, targetId: target.uid, amount: actualHeal });
          addLog(state, events, `${target.name} 恢复了 ${actualHeal} 点生命。`);
        } else {
          addLog(state, events, `${target.name} 生命已满。`);
        }

        if (overflow > 0 && actorTalent?.overhealShieldRatio) {
          const shieldBonus = Math.max(8, Math.round(overflow * actorTalent.overhealShieldRatio));
          applyOrRefreshStatus(target, 'shield', 2, shieldBonus, actor.uid, isSelfTarget);
          events.push({ type: 'status_applied', targetId: target.uid, status: 'shield', duration: 2 });
          addLog(state, events, `【妙手回春】溢出治疗化作 ${shieldBonus} 点护盾守护 ${target.name}！`);
        }
      }
      for (const eff of skill.effects ?? []) {
        if (rng() <= eff.chance) {
          const val = eff.status === 'shield' ? Math.round(effectiveAtk * (eff.valueScale ?? 1.0)) : undefined;
          applyOrRefreshStatus(target, eff.status, eff.duration, val, actor.uid, isSelfTarget);
          events.push({ type: 'status_applied', targetId: target.uid, status: eff.status, duration: eff.duration });
        }
      }
    }
    return;
  }

  // 敌方群体攻击时检查我方是否有存活无双【陷阵死志】为全队减伤
  const isAoeAttack = skill.targetType === 'all_enemies';
  const defenderSideTeamAoeReduce = isAoeAttack
    ? state.units
        .filter((u) => u.side !== actor.side && u.alive && u.side === 'ally')
        .reduce((maxRed, u) => Math.max(maxRed, getActiveUnitTalent(u)?.teamAoeDamageReduce ?? 0), 0)
    : 0;

  // 进攻 / 控制 / 舍命百分比类技能
  const hits = skill.hits ?? 1;
  for (const target of targets) {
    if (!target.alive) continue;
    const targetTalent = target.side === 'ally' ? getActiveUnitTalent(target) : null;

    for (let h = 0; h < hits; h += 1) {
      if (!target.alive) break;
      const defenseFactor = hasStatus(target, 'defenseDown') ? 1.3 : 1.0;
      const isCrit = rng() < 0.12;
      const critFactor = isCrit ? 1.3 : 1.0;

      // 无双被动增伤与减伤修饰
      let talentAtkMul = 1.0;
      if (skill.kind === 'magic' && actorTalent?.magicDamageBonus) {
        talentAtkMul += actorTalent.magicDamageBonus;
      }
      const targetHasDebuff = target.statuses.some(
        (s) =>
          s.remainingTurns > 0 &&
          (s.type === 'stun' ||
            s.type === 'silence' ||
            s.type === 'imprison' ||
            s.type === 'burn' ||
            s.type === 'defenseDown'),
      );
      if (targetHasDebuff && actorTalent?.debuffedTargetDamageBonus) {
        talentAtkMul += actorTalent.debuffedTargetDamageBonus;
      }

      let targetDefMul = 1.0 - defenderSideTeamAoeReduce;
      if (targetTalent?.lowHpDamageReduce && target.hp / target.maxHp < 0.5) {
        targetDefMul *= 1 - targetTalent.lowHpDamageReduce;
      }

      let rawDmg: number;
      let isPercent = false;
      if (skill.kind === 'sacrifice' && skill.targetMaxHpPercent) {
        isPercent = true;
        const hpRatio = target.isBoss
          ? (skill.bossMaxHpPercent ?? skill.targetMaxHpPercent * 0.5)
          : skill.targetMaxHpPercent;
        // 跨级超过 4 级挑战高阶 BOSS 时触发平滑压制与实力封顶，既保平级舍命爽感又杜绝低 15 级纯百分比逃课
        const severeLevelGap = target.isBoss ? Math.max(0, target.level - actor.level - 4) : 0;
        const gapScale = Math.max(0.35, 1 - severeLevelGap * 0.06);
        const rawPercentPart = Math.round(target.maxHp * hpRatio * gapScale);
        const percentPart = target.isBoss
          ? Math.min(rawPercentPart, Math.round(effectiveAtk * 9 + actor.maxHp * 0.9))
          : rawPercentPart;
        const atkPart = Math.round(effectiveAtk * skill.power);
        // 修复 #16：无双天赋（如「诡道借势」）统一作用于含舍命一击在内的进攻伤害
        rawDmg = Math.round((percentPart + atkPart) * defenseFactor * talentAtkMul * targetDefMul);
      } else {
        // 中后期（Lv.8+）提升重甲防御减伤系数，放大厚甲前排的承伤价值，打破纯速唯一解
        const defWeight = target.level >= 8 ? 0.58 : 0.48;
        const base = Math.max(8, effectiveAtk * skill.power - target.def * defWeight);
        rawDmg = Math.max(
          6,
          Math.round(base * (0.94 + rng() * 0.12) * defenseFactor * critFactor * talentAtkMul * targetDefMul),
        );
      }

      const finalDmg = absorbWithShield(target, rawDmg);
      target.hp = Math.max(0, target.hp - finalDmg);
      const killed = target.hp <= 0;
      if (killed) {
        target.alive = false;
        target.charging = undefined;
      }

      events.push({
        type: 'damage',
        actorId: actor.uid,
        targetId: target.uid,
        amount: finalDmg,
        isPercent,
        isCrit: !isPercent && isCrit,
        killed,
      });
      addLog(
        state,
        events,
        `${target.name} 受到 ${finalDmg} 点${isPercent ? '百分比重创' : isCrit ? '暴击伤害' : '伤害'}${killed ? '，倒地阵亡！' : '。'}`,
      );
    }

    // 无双天赋【暗影轻身】：普通攻击概率触发 65% 威力追击（修复 #17：正确吃破防、天赋与减伤倍率）
    if (
      skill.kind === 'basic' &&
      target.alive &&
      actorTalent?.basicFollowUpChance &&
      rng() <= actorTalent.basicFollowUpChance
    ) {
      const followDefFactor = hasStatus(target, 'defenseDown') ? 1.3 : 1.0;
      const followTargetDefMul =
        targetTalent?.lowHpDamageReduce && target.hp / target.maxHp < 0.5
          ? 1 - targetTalent.lowHpDamageReduce
          : 1.0;
      const followRaw = Math.max(
        8,
        Math.round((effectiveAtk * 0.65 - target.def * 0.35) * followDefFactor * followTargetDefMul),
      );
      const followFinal = absorbWithShield(target, followRaw);
      target.hp = Math.max(0, target.hp - followFinal);
      const killed = target.hp <= 0;
      if (killed) {
        target.alive = false;
        target.charging = undefined;
      }
      events.push({ type: 'damage', actorId: actor.uid, targetId: target.uid, amount: followFinal, killed });
      addLog(state, events, `【暗影轻身】${actor.name} 迅捷追击，追加 ${followFinal} 点伤害！`);
    }

    if (!target.alive) continue;

    // 结算技能附加状态与【打断 BOSS 蓄力大招】核心机制（修复 #15：BOSS 控制韧性真正防连续眩晕）
    for (const eff of skill.effects ?? []) {
      const isHardControl = eff.status === 'stun' || eff.status === 'silence' || eff.status === 'imprison';

      const canInterruptCharge =
        Boolean(target.charging) && target.charging!.interruptibleBy.includes(eff.status);

      let hitChance = eff.chance;
      if (canInterruptCharge && target.controlResilience === 0) {
        hitChance = 1.0;
      } else if (target.isBoss && isHardControl && target.controlResilience > 0) {
        // 区分蓄力破招与常态硬控：蓄力期间仍保有 85% 高破招爽感，非蓄力期受霸体保护免疫无限车轮永控
        hitChance = canInterruptCharge ? 0.85 : 0;
      }

      if (hitChance > 0 && rng() <= hitChance) {
        const statusVal =
          eff.status === 'burn'
            ? Math.max(12, Math.round(effectiveAtk * (eff.valueScale ?? 0.45)))
            : undefined;
        applyOrRefreshStatus(target, eff.status, eff.duration, statusVal, actor.uid);
        events.push({
          type: 'status_applied',
          targetId: target.uid,
          status: eff.status,
          duration: eff.duration,
        });

        // 非蓄力期常态硬控命中 BOSS 后赋予 2 回合霸体免控（杜绝先手沉默一路控死）；蓄力破招后下方另行置为 1 回合
        if (target.isBoss && isHardControl && !canInterruptCharge) {
          target.controlResilience = Math.max(target.controlResilience, 2);
        }

        if (canInterruptCharge && target.charging) {
          const brokenName = target.charging.name;
          target.charging = undefined;
          applyOrRefreshStatus(target, 'defenseDown', 2, undefined, actor.uid);
          target.controlResilience = 1;
          events.push({
            type: 'boss_interrupted',
            actorId: target.uid,
            byActorId: actor.uid,
            status: eff.status,
            skillName: brokenName,
          });
          addLog(
            state,
            events,
            `★ 破招打断！${actor.name} 成功打断了 ${target.name} 的蓄力大招【${brokenName}】，令其陷入【破防】！`,
          );

          // 无双天赋【洞若观火】：打断 BOSS 大招回复我方全体真气
          if (actorTalent?.interruptTeamMpRestore) {
            const mpGain = actorTalent.interruptTeamMpRestore;
            for (const ally of state.units) {
              if (ally.side === actor.side && ally.alive) {
                ally.mp = Math.min(ally.maxMp, ally.mp + mpGain);
              }
            }
            addLog(state, events, `【洞若观火】破招回气，我方全体回复 ${mpGain} 点真气！`);
          }
        }
      } else {
        events.push({
          type: 'status_applied',
          targetId: target.uid,
          status: eff.status,
          duration: 0,
          resisted: true,
        });
        addLog(
          state,
          events,
          hitChance === 0
            ? `${target.name} 处于【霸体免控】保护期（余 ${target.controlResilience} 回合），请留控等待红光蓄力破招！`
            : `${target.name} 抵抗了状态效果！`,
        );
      }
    }
  }
}

const CLEANSEABLE_DEBUFFS: ReadonlySet<StatusType> = new Set([
  'burn',
  'defenseDown',
  'silence',
  'stun',
  'imprison',
]);

/** 计算丹药对单个友方目标的理论与实际回复量（兼容固定保底 + 最大生命/真气百分比 + 净化负面状态） */
export function getBattleItemEffect(
  item: ItemDef,
  target: BattleUnit,
): { reason?: string; healHp: number; healMp: number; cleansed?: boolean } {
  const unavailable = (reason: string) => ({ reason, healHp: 0, healMp: 0 });
  if (item.category !== 'consumable') {
    return unavailable(`【${item.name}】不是可在战斗中使用的补给丹药`);
  }
  if (target.side !== 'ally') return unavailable('请选择有效的友方目标');

  const rawHp = Math.max(
    item.healHp ?? 0,
    item.healHpPercent ? Math.round(target.maxHp * item.healHpPercent) : 0,
  );
  const rawMp = Math.max(
    item.healMp ?? 0,
    item.healMpPercent ? Math.round(target.maxMp * item.healMpPercent) : 0,
  );

  if (item.revive) {
    if (target.alive) return unavailable('仅可复活阵亡队友');
    return { healHp: Math.min(target.maxHp, rawHp || 100), healMp: 0 };
  }
  if (!target.alive) return unavailable('已阵亡，请用还魂散');

  const healHp = Math.min(rawHp, Math.max(0, target.maxHp - target.hp));
  const healMp = Math.min(rawMp, Math.max(0, target.maxMp - target.mp));
  const hasDebuff =
    Boolean(item.cleanseDebuffs) &&
    target.statuses.some((s) => CLEANSEABLE_DEBUFFS.has(s.type) && s.remainingTurns > 0);

  if (!healHp && !healMp && !hasDebuff) {
    return unavailable(
      item.cleanseDebuffs && !item.healHp && !item.healHpPercent
        ? '无异常且真气已满'
        : item.healMp || item.healMpPercent
          ? '生命和真气已满'
          : '生命已满',
    );
  }
  return hasDebuff ? { healHp, healMp, cleansed: true } : { healHp, healMp };
}

/** 玩家执行一条战斗指令（技能 / 道具 / 招降 / 防御） */
export function executeBattleCommand(
  prevState: BattleState,
  command: BattleCommand,
  rng: RngFn = defaultRng,
): { state: BattleState; events: BattleEvent[] } {
  const state = cloneBattleState(prevState);
  const events: BattleEvent[] = [];

  if (state.phase !== 'player_input' || state.activeUnitId !== command.actorId) {
    return { state, events };
  }

  const actor = state.units.find((u) => u.uid === command.actorId);
  if (!actor || !actor.alive) {
    return { state, events };
  }

  if (command.type === 'skill') {
    const tier = actor.skillMastery?.[command.skillId] ?? 1;
    const skill = getEffectiveSkillDef(command.skillId, tier);
    if (!actor.skillIds.includes(skill.id)) {
      throw new Error(`${actor.name} 未习得技能 ${skill.name}`);
    }
    if (hasStatus(actor, 'silence') && skill.kind !== 'basic') {
      throw new Error(`${actor.name} 处于【沉默】状态，仅可使用普通攻击！`);
    }
    if ((actor.cooldowns[skill.id] ?? 0) > 0) {
      throw new Error(`技能【${skill.name}】冷却中`);
    }
    if (actor.mp < skill.mpCost) {
      throw new Error(`真气不足，无法施放【${skill.name}】`);
    }
    performSkill(state, actor, skill, command.targetId, events, rng);
  } else if (command.type === 'item') {
    // 修复 #30：严格执行战斗模式 allowItems 限制与丹药类别校验
    if (!state.allowItems) {
      throw new Error('当前战斗模式禁止使用道具');
    }
    const count = state.inventory[command.itemId] ?? 0;
    if (count <= 0) {
      throw new Error('背包中该道具数量不足');
    }
    const item = getItemDef(command.itemId);
    if (item.targetAllAllies) {
      const aliveAllies = state.units.filter((u) => u.side === 'ally' && u.alive);
      const effects = aliveAllies.map((ally) => ({ ally, eff: getBattleItemEffect(item, ally) }));
      const valid = effects.filter((entry) => !entry.eff.reason);
      if (valid.length === 0) {
        throw new Error('全队状态已满，暂不需要使用群体丹药');
      }
      state.inventory[command.itemId] = count - 1;
      for (const { ally, eff } of valid) {
        ally.hp = Math.min(ally.maxHp, ally.hp + eff.healHp);
        ally.mp = Math.min(ally.maxMp, ally.mp + eff.healMp);
        if (eff.cleansed) {
          ally.statuses = ally.statuses.filter((s) => !CLEANSEABLE_DEBUFFS.has(s.type));
        }
        events.push({
          type: 'item_used',
          actorId: actor.uid,
          targetId: ally.uid,
          itemId: item.id,
          itemName: item.name,
          healHp: eff.healHp,
          healMp: eff.healMp,
          cleansed: eff.cleansed,
        });
      }
      addLog(
        state,
        events,
        `${actor.name} 施放群体灵药【${item.name}】，为 ${valid.length} 位队友恢复状态！`,
      );
    } else {
      const target = state.units.find((u) => u.uid === command.targetId);
      if (!target) {
        throw new Error('请选择有效的友方目标');
      }
      const { reason, healHp, healMp, cleansed } = getBattleItemEffect(item, target);
      if (reason) throw new Error(reason);
      state.inventory[command.itemId] = count - 1;
      const revived = !target.alive;
      target.alive = true;
      target.hp = revived ? healHp : target.hp + healHp;
      target.mp = Math.min(target.maxMp, target.mp + healMp);
      if (cleansed) {
        target.statuses = target.statuses.filter((s) => !CLEANSEABLE_DEBUFFS.has(s.type));
      }
      events.push({
        type: 'item_used',
        actorId: actor.uid,
        targetId: target.uid,
        itemId: item.id,
        itemName: item.name,
        healHp,
        healMp,
        revived,
        cleansed,
      });
      addLog(
        state,
        events,
        `${actor.name} 对 ${target.name} 使用了【${item.name}】${
          revived ? '，成功救活队友！' : cleansed ? '，并净化了负面状态！' : '。'
        }`,
      );
    }
  } else if (command.type === 'capture') {
    if (!state.allowCapture) {
      throw new Error('当前战斗模式禁止招降');
    }
    const target = state.units.find((u) => u.uid === command.targetId && u.side === 'enemy' && u.alive);
    if (!target || !target.capturable || target.isBoss) {
      throw new Error('该目标不可招降');
    }
    let usedTalisman: string | undefined;
    if (command.itemId) {
      const count = state.inventory[command.itemId] ?? 0;
      if (count <= 0) {
        throw new Error('所选招降符不足');
      }
      state.inventory[command.itemId] = count - 1;
      usedTalisman = command.itemId;
    }

    const chance = calculateCaptureChance(target, usedTalisman);
    const success = rng() <= chance;
    events.push({
      type: 'skill_cast',
      actorId: actor.uid,
      skillId: 'capture',
      skillName: usedTalisman ? getItemDef(usedTalisman).name : '战阵招降',
      vfx: 'capture_seal',
      targetIds: [target.uid],
    });
    events.push({
      type: 'capture_attempt',
      actorId: actor.uid,
      targetId: target.uid,
      chance,
      success,
      targetName: target.name,
    });

    if (success) {
      target.alive = false;
      target.captured = true;
      state.capturedTemplates.push({
        templateId: target.templateId,
        level: target.level,
        name: target.name,
      });
      const CAPTURE_PLEDGE: Record<string, string> = {
        qingnang_acolyte: '「以后大伙儿的伤药与调理就包在我身上啦！」',
        wei_xunyou: '「少侠慧眼识人，荀攸愿献奇谋佐君平定乱世！」',
        shu_guanping: '「既蒙少侠不弃，关平愿提青龙刀效死力！」',
        wu_lubo: '「火计遇明主，愿助少侠焚尽奸邪！」',
        qun_jushu: '「奇门诡道，愿为少侠执棋破局！」',
        unit_gaoshun: '「陷阵之志，有死无生！高顺归麾！」',
        unit_zhouyu: '「曲有误，周郎顾——既遇知音，江东水火任君驱驰！」',
        unit_zhaoyun: '「常山赵子龙在此，愿随少侠七进七出！」',
        unit_wolong: '「少侠胸怀天下，孔明愿效绵薄之力共定乾坤！」',
      };
      const pledge = CAPTURE_PLEDGE[target.templateId];
      addLog(
        state,
        events,
        `★ 招降成功！${target.name} 甘愿归降麾下（成功率 ${Math.round(chance * 100)}%）${
          pledge ? `：${pledge}` : '！'
        }`,
      );
    } else {
      addLog(
        state,
        events,
        `招降未果（当前成功率 ${Math.round(chance * 100)}%），先削低血量或施加控制后再试！`,
      );
    }
  } else if (command.type === 'defend') {
    const shieldVal = Math.max(20, Math.round(actor.maxHp * 0.16));
    // 修复 #7：标记为本回合新施加的自身增益，行动结束时不立即过期，能稳稳抵挡敌方下一次出手
    applyOrRefreshStatus(actor, 'shield', 1, shieldVal, actor.uid, true);
    actor.mp = Math.min(actor.maxMp, actor.mp + 12);
    events.push({ type: 'defend', actorId: actor.uid });
    addLog(state, events, `${actor.name} 严阵防御，凝聚 ${shieldVal} 点护盾并回复 12 点真气。`);
  }

  tickStatusesOnTurnEnd(actor);
  advanceToNextActor(state, events, rng);
  return { state, events };
}

/** 推进当前敌方单位的一次 AI 行动 */
export function advanceEnemyTurn(
  prevState: BattleState,
  rng: RngFn = defaultRng,
): { state: BattleState; events: BattleEvent[] } {
  const state = cloneBattleState(prevState);
  const events: BattleEvent[] = [];

  if (state.phase !== 'enemy_turn' || !state.activeUnitId) {
    return { state, events };
  }

  const actor = state.units.find((u) => u.uid === state.activeUnitId);
  if (!actor || !actor.alive) {
    advanceToNextActor(state, events, rng);
    return { state, events };
  }

  const silenced = hasStatus(actor, 'silence');

  // BOSS 专属蓄力与释放大招逻辑
  if (actor.isBoss && actor.bossChargeSkills && actor.bossChargeSkills.length > 0) {
    actor.bossTurnCount += 1;

    if (actor.charging) {
      actor.charging.remainingTurns -= 1;
      if (actor.charging.remainingTurns <= 0) {
        const ultimateSkill = getSkillDef(actor.charging.skillId);
        // 若恰好在最后关头被沉默且属于法术大招，则无法施法降级普攻
        if (silenced && actor.charging.chargeKind === 'magic') {
          addLog(state, events, `${actor.name} 受【沉默】所限，无法念出妖咒，只能普攻！`);
          actor.charging = undefined;
          performSkill(state, actor, getSkillDef('basic_attack'), undefined, events, rng);
        } else {
          actor.charging = undefined;
          performSkill(state, actor, ultimateSkill, undefined, events, rng);
        }
        tickStatusesOnTurnEnd(actor);
        if (actor.controlResilience > 0) actor.controlResilience -= 1;
        advanceToNextActor(state, events, rng);
        return { state, events };
      }
    } else if (actor.bossTurnCount % actor.bossChargeSkills[0].intervalTurns === 0) {
      const pickIndex =
        Math.floor(actor.bossTurnCount / actor.bossChargeSkills[0].intervalTurns - 1) %
        actor.bossChargeSkills.length;
      const chosen = actor.bossChargeSkills[pickIndex];
      actor.charging = {
        skillId: chosen.skillId,
        name: chosen.name,
        chargeKind: chosen.chargeKind,
        remainingTurns: chosen.chargeTurns,
        interruptibleBy: [...chosen.interruptibleBy],
        warningText: chosen.warningText,
      };
      events.push({
        type: 'boss_charge_start',
        actorId: actor.uid,
        skillName: chosen.name,
        warningText: chosen.warningText,
        interruptibleBy: [...chosen.interruptibleBy],
      });
      addLog(state, events, `⚠ ${chosen.warningText}`);
      tickStatusesOnTurnEnd(actor);
      // 蓄力回合本身代表 BOSS 已完整执行 1 回合行动，此时自然衰减控制韧性，保证玩家能精准打断本次大招
      if (actor.controlResilience > 0) actor.controlResilience -= 1;
      advanceToNextActor(state, events, rng);
      return { state, events };
    }
  }

  // 普通敌方与 BOSS 非蓄力回合的智能选技（修复 #19：多伤员时药童优先释放群体治疗【青囊济世】）
  const availableSkills = actor.skillIds
    .map((id) => getSkillDef(id))
    .filter((s) => {
      if (silenced && s.kind !== 'basic') return false;
      if ((actor.cooldowns[s.id] ?? 0) > 0) return false;
      return actor.mp >= s.mpCost;
    });

  let chosenSkill = getSkillDef('basic_attack');
  const allies = state.units.filter((u) => u.side === 'enemy' && u.alive);
  const injuredAllies = allies
    .filter((u) => u.hp / u.maxHp < 0.72)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  const injuredAlly = injuredAllies[0];

  const groupHealSkill = availableSkills.find(
    (s) => s.kind === 'heal' && s.targetType === 'all_allies' && s.power >= 1.0,
  );
  const singleHealSkill = availableSkills.find(
    (s) => s.kind === 'heal' && s.targetType === 'single_ally',
  );
  const specialSkills = availableSkills.filter((s) => s.kind !== 'basic' && s.kind !== 'heal');

  if (injuredAllies.length >= 2 && groupHealSkill && rng() < 0.85) {
    chosenSkill = groupHealSkill;
  } else if (injuredAlly && (singleHealSkill || groupHealSkill) && rng() < 0.75) {
    chosenSkill = singleHealSkill ?? groupHealSkill!;
  } else if (specialSkills.length > 0 && rng() < 0.58) {
    chosenSkill = specialSkills[Math.floor(rng() * specialSkills.length)];
  }

  const playerAllies = state.units.filter((u) => u.side === 'ally' && u.alive);
  let targetId: string | undefined;
  if (chosenSkill.targetType === 'single_enemy' && playerAllies.length > 0) {
    const pick = playerAllies[Math.floor(rng() * playerAllies.length)];
    targetId = pick?.uid;
  } else if (chosenSkill.targetType === 'single_ally' && injuredAlly) {
    targetId = injuredAlly.uid;
  }

  performSkill(state, actor, chosenSkill, targetId, events, rng);
  tickStatusesOnTurnEnd(actor);
  // BOSS 完成一次真实行动后自然衰减控制韧性
  if (actor.isBoss && actor.controlResilience > 0) {
    actor.controlResilience -= 1;
  }
  advanceToNextActor(state, events, rng);
  return { state, events };
}

/**
 * 自动打怪智能 AI：解放双手、自动释放绝技，但绝不乱消耗玩家的招降符和稀有丹药。
 * 优先级：1. 精准打断 BOSS 蓄力大招 -> 2. 队友血量偏低时抬血护航 -> 3. 安全血线舍命一击 -> 4. 群攻/连击/高效技能 -> 5. 普攻。
 */
export function chooseAutoBattleCommand(state: BattleState, actorId: string): BattleCommand | null {
  if (state.phase !== 'player_input' || state.activeUnitId !== actorId) {
    return null;
  }
  const actor = state.units.find((u) => u.uid === actorId && u.side === 'ally' && u.alive);
  if (!actor) return null;

  const aliveEnemies = state.units.filter((u) => u.side === 'enemy' && u.alive);
  const aliveAllies = state.units.filter((u) => u.side === 'ally' && u.alive);
  if (aliveEnemies.length === 0) return null;

  const silenced = hasStatus(actor, 'silence');
  const usableSkills = actor.skillIds
    .map((id) => getEffectiveSkillDef(id, actor.skillMastery?.[id] ?? 1))
    .filter((sk) => {
      if (silenced && sk.kind !== 'basic') return false;
      if ((actor.cooldowns[sk.id] ?? 0) > 0) return false;
      return actor.mp >= sk.mpCost;
    });

  // 1. 破招优先：敌方有 BOSS 正在蓄力大招，且当前角色握有对应可打断控制技能
  const chargingBoss = aliveEnemies.find((e) => e.charging);
  if (chargingBoss?.charging) {
    const breaker = usableSkills.find((sk) =>
      (sk.effects ?? []).some((eff) => chargingBoss.charging!.interruptibleBy.includes(eff.status)),
    );
    if (breaker) {
      return {
        type: 'skill',
        actorId: actor.uid,
        skillId: breaker.id,
        targetId: chargingBoss.uid,
      };
    }
  }

  // 2. 治疗护航：友军有伤员时优先回血或群体青囊济世
  const injuredAllies = aliveAllies
    .filter((a) => a.hp / a.maxHp < 0.6)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
  if (injuredAllies.length > 0) {
    const groupHeal = usableSkills.find(
      (sk) => sk.kind === 'heal' && sk.targetType === 'all_allies' && sk.power >= 1.0,
    );
    if (groupHeal && injuredAllies.length >= 2) {
      return { type: 'skill', actorId: actor.uid, skillId: groupHeal.id };
    }
    const singleHeal = usableSkills.find(
      (sk) => sk.kind === 'heal' && sk.targetType === 'single_ally',
    );
    if (singleHeal) {
      return {
        type: 'skill',
        actorId: actor.uid,
        skillId: singleHeal.id,
        targetId: injuredAllies[0].uid,
      };
    }
    if (groupHeal) {
      return { type: 'skill', actorId: actor.uid, skillId: groupHeal.id };
    }
  }

  // 辅助增益技能（如铁壁护心）：首回合或全队尚无鼓舞时顺手开盾鼓舞
  const buffSkill = usableSkills.find(
    (sk) =>
      sk.kind === 'heal' &&
      sk.targetType === 'all_allies' &&
      (sk.effects ?? []).some((e) => e.status === 'shield' || e.status === 'attackUp'),
  );
  if (buffSkill && !hasStatus(actor, 'attackUp') && aliveEnemies.length >= 2) {
    return { type: 'skill', actorId: actor.uid, skillId: buffSkill.id };
  }

  // 选择优先集火目标：BOSS 优先，其次血量偏低的敌方便于快速减员
  const focusTarget =
    aliveEnemies.find((e) => e.isBoss) ??
    [...aliveEnemies].sort((a, b) => a.hp - b.hp)[0];

  // 3. 安全血线下的【舍命一击】：血量 > 55% 且面对 BOSS 或厚血目标时果断释放
  const sacrificeSkill = usableSkills.find((sk) => sk.kind === 'sacrifice');
  if (
    sacrificeSkill &&
    actor.hp / actor.maxHp > 0.55 &&
    (focusTarget.isBoss || focusTarget.hp >= 160)
  ) {
    return {
      type: 'skill',
      actorId: actor.uid,
      skillId: sacrificeSkill.id,
      targetId: focusTarget.uid,
    };
  }

  // 4. 敌方 >= 2 人时优先全体 AOE（如【火烧燎原】）
  if (aliveEnemies.length >= 2) {
    const aoeSkill = usableSkills.find(
      (sk) => sk.targetType === 'all_enemies' && sk.kind !== 'basic',
    );
    if (aoeSkill) {
      return { type: 'skill', actorId: actor.uid, skillId: aoeSkill.id };
    }
  }

  // 5. 选择最高有效倍率单体主动技（修复 #20：凡带有眩晕/沉默/禁锢打断效果的技能——含高顺物理技「陷阵冲锋」——遇未蓄力 BOSS 时一律留手专等断大）
  const hasBossAlive = aliveEnemies.some((e) => e.isBoss);
  const isInterruptSkill = (sk: SkillDef) =>
    Boolean(sk.interruptTags && sk.interruptTags.length > 0) ||
    (sk.effects ?? []).some(
      (e) => e.status === 'stun' || e.status === 'silence' || e.status === 'imprison',
    );
  const offensiveSkills = usableSkills
    .filter((sk) => {
      if (sk.kind === 'basic' || sk.kind === 'heal' || sk.kind === 'sacrifice') return false;
      if (hasBossAlive && !chargingBoss && (sk.kind === 'control' || isInterruptSkill(sk))) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.power * (b.hits ?? 1) - a.power * (a.hits ?? 1));

  if (offensiveSkills.length > 0) {
    return {
      type: 'skill',
      actorId: actor.uid,
      skillId: offensiveSkills[0].id,
      targetId: offensiveSkills[0].targetType === 'single_enemy' ? focusTarget.uid : undefined,
    };
  }

  // 6. 兜底普攻
  return {
    type: 'skill',
    actorId: actor.uid,
    skillId: 'basic_attack',
    targetId: focusTarget.uid,
  };
}

/**
 * 战败后使用元宝原地满血复活再战：
 * 保留全部敌方当前残血与异常状态，我方全体满血满气清除负面异常，并立即将本轮首动权交还我方首位英雄。
 */
export function reviveBattlePartyInPlace(prevState: BattleState): {
  state: BattleState;
  events: BattleEvent[];
} {
  const state = cloneBattleState(prevState);
  const events: BattleEvent[] = [];

  for (const unit of state.units) {
    if (unit.side !== 'ally') continue;
    unit.alive = true;
    unit.hp = unit.maxHp;
    unit.mp = unit.maxMp;
    unit.statuses = unit.statuses.filter((s) => !CLEANSEABLE_DEBUFFS.has(s.type));
    events.push({ type: 'heal', actorId: unit.uid, targetId: unit.uid, amount: unit.maxHp });
  }

  state.reviveCount = (state.reviveCount ?? 0) + 1;
  state.round += 1;
  // 我方复活反打：重新按速度排序且让我方最快单位率先出手
  const allies = state.units.filter((u) => u.side === 'ally' && u.alive).sort((a, b) => b.spd - a.spd);
  const enemies = state.units
    .filter((u) => u.side === 'enemy' && u.alive)
    .sort((a, b) => b.spd - a.spd);
  state.turnOrder = [...allies, ...enemies].map((u) => u.uid);
  state.turnCursor = 1;
  state.activeUnitId = allies[0]?.uid ?? null;
  state.phase = state.activeUnitId ? 'player_input' : 'defeat';

  events.push({ type: 'round_start', round: state.round });
  addLog(state, events, '✦ 天命回春！消耗元宝全队原地满血满气复活，乘胜反击！');
  if (allies[0]) {
    events.push({
      type: 'turn_start',
      actorId: allies[0].uid,
      actorName: allies[0].name,
      side: 'ally',
    });
  }
  return { state, events };
}
