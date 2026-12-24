import { describe, expect, it } from 'vitest';
import {
  applyBattleVictory,
  breakthroughSkillTier,
  buyFromRegionShop,
  buyFromWanderingMerchant,
  completePrologueAndAdopt,
  createBattle,
  createNewGameState,
  executeBattleCommand,
  getActivePartyUnits,
  getEffectiveSkillDef,
  getSellUnitPrice,
  getUnitSkillMastery,
  sellInventoryItem,
  studySkillWithMaterial,
} from '../src/index.js';

describe('阶段 D & E：技能四重境界升级、城池商铺、旧装备回收与随机云游商人', () => {
  it('技能实战释放自动涨熟练度，配合武学残页可从入门一路突破至化境并触发招牌质变', () => {
    let state = completePrologueAndAdopt(createNewGameState('化境武圣', 'warrior'));
    const heroUid = state.roster[0].uid;

    // 1. 实战释放【舍命一击】1 次 -> 胜利结算自动 +15 熟练度
    const { state: battleInit } = createBattle(
      getActivePartyUnits(state),
      'ch1_stage1',
      state.inventory,
      () => 0.1,
    );
    const heroBattle = battleInit.units.find((u) => u.isHero)!;
    const enemy = battleInit.units.find((u) => u.side === 'enemy')!;
    battleInit.phase = 'player_input';
    battleInit.activeUnitId = heroBattle.uid;

    const castRes = executeBattleCommand(
      battleInit,
      { type: 'skill', actorId: heroBattle.uid, skillId: 'she_ming_yi_ji', targetId: enemy.uid },
      () => 0.1,
    );
    expect(castRes.state.skillUsageCounts[heroUid]?.she_ming_yi_ji).toBe(1);

    const settled = applyBattleVictory(
      state,
      'ch1_stage1',
      { gold: 85, exp: 75, items: [], capturedUnits: [] },
      castRes.state.inventory,
      [{ uid: heroUid, hp: 120, mp: 40 }],
      castRes.state.skillUsageCounts,
      () => 0.99,
    );
    state = settled.state;
    expect(getUnitSkillMastery(state.roster[0], 'she_ming_yi_ji')).toEqual({
      tier: 1,
      proficiency: 5,
    });

    // 2. 连续使用 5 张【武学残页】（每次 +25）补满入门门槛 120 并突破至第 2 重「精通」
    state.gold = 2000;
    state.inventory.wu_xue_can_ye = 20;
    for (let i = 0; i < 5; i += 1) {
      const studyRes = studySkillWithMaterial(state, heroUid, 'she_ming_yi_ji', 'wu_xue_can_ye');
      expect(studyRes.ok).toBe(true);
      state = studyRes.state;
    }
    expect(getUnitSkillMastery(state.roster[0], 'she_ming_yi_ji').proficiency).toBe(120);

    const bt1 = breakthroughSkillTier(state, heroUid, 'she_ming_yi_ji');
    expect(bt1.ok).toBe(true);
    state = bt1.state;
    expect(getUnitSkillMastery(state.roster[0], 'she_ming_yi_ji').tier).toBe(2);

    // 3. 验证「化境」质变参数：对 BOSS 占比提升至 18%，自身消耗降至 28%，画地成牢冷却 -1 且附加回气
    const apexSheMing = getEffectiveSkillDef('she_ming_yi_ji', 4);
    expect(apexSheMing.bossMaxHpPercent).toBe(0.18);
    expect(apexSheMing.selfMaxHpCostPercent).toBe(0.28);

    const apexPrison = getEffectiveSkillDef('hua_di_cheng_lao', 4);
    expect(apexPrison.cooldown).toBe(2);
    expect(apexPrison.bonusMpRestore).toBe(12);
  });

  it('城池常驻商铺支持批量扫货与旧装备 50% 回收，战后可随机刷出云游商人并限量特惠抢购', () => {
    let state = completePrologueAndAdopt(createNewGameState('扫货达人', 'strategist'));
    state.gold = 1000;

    // 1. 道具商批量扫货 5 瓶金疮药
    const buyRes = buyFromRegionShop(state, 'jin_chuang_yao', 5);
    expect(buyRes.ok).toBe(true);
    state = buyRes.state;
    expect(state.inventory.jin_chuang_yao).toBe(9);
    expect(state.gold).toBe(1000 - 25 * 5);

    // 2. 向兵甲商出售淘汰鞋子回笼铜钱
    const sellPrice = getSellUnitPrice('boots_swift_cloth');
    const goldBeforeSell = state.gold;
    const sellRes = sellInventoryItem(state, 'boots_swift_cloth', 1);
    expect(sellRes.ok).toBe(true);
    state = sellRes.state;
    expect(state.gold).toBe(goldBeforeSell + sellPrice);
    expect(state.inventory.boots_swift_cloth).toBeUndefined();

    // 3. 战后随机触发云游奇遇商人（传入低 rng 确保刷出），并抢购其打折货品
    const winWithMerchant = applyBattleVictory(
      state,
      'ch1_stage1',
      { gold: 85, exp: 75, items: [], capturedUnits: [] },
      state.inventory,
      [{ uid: state.roster[0].uid, hp: 100, mp: 50 }],
      {},
      () => 0.1,
    );
    state = winWithMerchant.state;
    expect(state.wanderingMerchant).toBeTruthy();
    expect(winWithMerchant.merchantNotice).toContain('奇遇');

    const firstOffer = state.wanderingMerchant!.offers[0];
    expect(firstOffer.unitPrice).toBeLessThan(firstOffer.originalUnitPrice);
    const wmBuy = buyFromWanderingMerchant(state, firstOffer.offerId);
    expect(wmBuy.ok).toBe(true);
    expect(wmBuy.state.wanderingMerchant!.offers[0].stock).toBe(firstOffer.stock - 1);
  });
});
