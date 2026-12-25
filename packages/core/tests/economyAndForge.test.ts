import { describe, expect, it } from 'vitest';
import {
  applyBattleVictory,
  computeUnitStatsInGame,
  confirmSlotAffix,
  confirmUnitInnateTrait,
  createBattle,
  createNewGameState,
  enhanceUnitEquipSlot,
  equipItemOnUnit,
  executeBattleCommand,
  executeGachaPull,
  exportSaveJson,
  getBattleItemEffect,
  importSaveJson,
  ITEMS,
  reviveBattlePartyInPlace,
  rollSlotAffixPreview,
  rollUnitInnateTraitPreview,
  spendYuanbaoForBattleRevive,
} from '../src/index.js';

describe('元宝经济 / 清心解毒丹 / 原地复活 / 十连抽奖 / 洗特性与装备强化词条', () => {
  it('清心解毒丹可净化全部 5 类异常状态（含眩晕与画地成牢）并回气', () => {
    const gs = createNewGameState('解控少侠', 'warrior');
    const hero = gs.roster[0];
    const { state: battle } = createBattle([hero], 'ch1_stage1', gs.inventory, () => 0.5);
    const ally = battle.units.find((u) => u.side === 'ally')!;
    ally.mp = Math.max(0, ally.maxMp - 25);
    ally.statuses = [
      { type: 'stun', remainingTurns: 1 },
      { type: 'imprison', remainingTurns: 1 },
      { type: 'silence', remainingTurns: 2 },
      { type: 'burn', remainingTurns: 2, value: 10 },
      { type: 'defenseDown', remainingTurns: 2 },
    ];

    const item = ITEMS.qing_xin_dan;
    const eff = getBattleItemEffect(item, ally);
    expect(eff.reason).toBeUndefined();
    expect(eff.cleansed).toBe(true);
    expect(eff.healMp).toBeGreaterThan(0);

    const next = executeBattleCommand(battle, {
      type: 'item',
      actorId: ally.uid,
      itemId: 'qing_xin_dan',
      targetId: ally.uid,
    });
    const afterAlly = next.state.units.find((u) => u.uid === ally.uid)!;
    expect(afterAlly.statuses).toHaveLength(0);
  });

  it('元宝原地复活应保留敌方残血并满血满气复活我方，且每场限 2 次', () => {
    const gs = createNewGameState('不屈少侠', 'warrior');
    const hero = gs.roster[0];
    const { state: battle } = createBattle([hero], 'ch1_stage1', gs.inventory, () => 0.5);
    const enemy = battle.units.find((u) => u.side === 'enemy')!;
    const ally = battle.units.find((u) => u.side === 'ally')!;
    enemy.hp = 12;
    ally.hp = 0;
    ally.alive = false;
    battle.phase = 'defeat';

    const pay1 = spendYuanbaoForBattleRevive(gs, 0);
    expect(pay1.ok).toBe(true);
    expect(pay1.cost).toBe(30);
    expect(pay1.state.yuanbao).toBe(gs.yuanbao - 30);

    const revived = reviveBattlePartyInPlace(battle);
    const afterAlly = revived.state.units.find((u) => u.uid === ally.uid)!;
    const afterEnemy = revived.state.units.find((u) => u.uid === enemy.uid)!;
    expect(afterAlly.alive).toBe(true);
    expect(afterAlly.hp).toBe(afterAlly.maxHp);
    expect(afterEnemy.hp).toBe(12);
    expect(revived.state.reviveCount).toBe(1);
    expect(revived.state.phase).toBe('player_input');

    const pay3 = spendYuanbaoForBattleRevive(pay1.state, 2);
    expect(pay3.ok).toBe(false);
  });

  it('首通关卡自动赠元宝，天命十连抽应扣 720 元宝且必出紫/金与 30 抽硬保底出金', () => {
    let gs = createNewGameState('欧皇少侠', 'strategist');
    const hero = gs.roster[0];
    const win = applyBattleVictory(
      gs,
      'ch1_stage1',
      { gold: 80, exp: 70, items: [], capturedUnits: [] },
      gs.inventory,
      [{ uid: hero.uid, hp: hero.hp, mp: hero.mp }],
    );
    expect(win.yuanbaoGained).toBe(30);
    expect(win.state.yuanbao).toBe(230);

    gs = { ...win.state, yuanbao: 2500, gachaPity: 20 };
    // 主角未满 Lv.5 时禁止进入抽奖
    const blocked = executeGachaPull(gs, 10, () => 0.95);
    expect(blocked.ok).toBe(false);

    // 升至 Lv.5 后正常解锁，并使用较高随机数验证第 10 抽触发 30 抽金色大保底
    gs.roster[0].level = 5;
    const pull = executeGachaPull(gs, 10, () => 0.95);
    expect(pull.ok).toBe(true);
    expect(pull.rewards).toHaveLength(10);
    expect(pull.state.yuanbao).toBe(2500 - 720);
    expect(pull.rewards.some((r) => r.rarity === 'legendary')).toBe(true);
    expect(pull.state.gachaPity).toBe(0);
  });

  it('易筋重洗特性与装备槽强化(+1~+10)/洗词条应真实提升面板且换装继承、存档兼容', () => {
    let gs = createNewGameState('锻造少侠', 'warrior');
    gs.gold = 5000;
    gs.inventory.weapon_bronze_blade = 1;
    gs.inventory.weapon_qinggang_sword = 1;
    gs.inventory.xuan_tie_shi = 50;
    const heroUid = gs.roster[0].uid;

    gs = equipItemOnUnit(gs, heroUid, 'weapon_bronze_blade').state;
    const beforeStats = computeUnitStatsInGame(gs, gs.roster[0]);

    // 连续强化武器槽 3 次 -> 解锁精炼词条且面板显著提高
    for (let i = 0; i < 3; i += 1) {
      const enh = enhanceUnitEquipSlot(gs, heroUid, 'weapon', () => 0.95);
      expect(enh.ok).toBe(true);
      gs = enh.state;
    }
    expect(gs.roster[0].slotEnhancements?.weapon?.level).toBe(3);
    expect(gs.roster[0].slotEnhancements?.weapon?.affixId).toBeTruthy();

    const afterEnhStats = computeUnitStatsInGame(gs, gs.roster[0]);
    expect(afterEnhStats.atk).toBeGreaterThan(beforeStats.atk);

    // 洗词条预览 + 确认替换
    const previewAffix = rollSlotAffixPreview(gs, heroUid, 'weapon', 'yuanbao', () => 0.95);
    expect(previewAffix.ok).toBe(true);
    expect(previewAffix.candidateAffixId).toBe('affix_celestial');
    gs = confirmSlotAffix(previewAffix.state, heroUid, 'weapon', previewAffix.candidateAffixId!).state;
    expect(gs.roster[0].slotEnhancements?.weapon?.affixId).toBe('affix_celestial');

    // 换上青釭神剑后，+3 强化与【天罡无双】词条永久继承
    gs = equipItemOnUnit(gs, heroUid, 'weapon_qinggang_sword').state;
    expect(gs.roster[0].slotEnhancements?.weapon?.level).toBe(3);
    expect(gs.roster[0].slotEnhancements?.weapon?.affixId).toBe('affix_celestial');

    // 易筋洗髓重洗先天特性预览 + 确认
    const traitPreview = rollUnitInnateTraitPreview(gs, heroUid, 'yuanbao', () => 0.95);
    expect(traitPreview.ok).toBe(true);
    expect(traitPreview.candidateTraitId).toBeTruthy();
    gs = confirmUnitInnateTrait(traitPreview.state, heroUid, traitPreview.candidateTraitId!).state;
    expect(gs.roster[0].innateTraitId).toBe(traitPreview.candidateTraitId);

    // 导入导出迁移完整性校验
    const roundtrip = importSaveJson(exportSaveJson(gs));
    expect(roundtrip.yuanbao).toBe(gs.yuanbao);
    expect(roundtrip.roster[0].slotEnhancements?.weapon?.level).toBe(3);
    expect(roundtrip.roster[0].slotEnhancements?.weapon?.affixId).toBe('affix_celestial');
  });
});
