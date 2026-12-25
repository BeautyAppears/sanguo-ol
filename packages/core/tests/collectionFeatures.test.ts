import { describe, expect, it } from 'vitest';
import {
  applyBattleVictory,
  applyEncounterChoice,
  computeReputationBonus,
  computeUnitStatsInGame,
  createBattle,
  createNewGameState,
  exportSaveJson,
  fuseDuplicateUnit,
  getInnateTraitDef,
  importSaveJson,
  instantiateFollower,
  JIANGHU_ENCOUNTERS,
  pickBattleOpeningBanter,
  rollInnateTrait,
  triggerManualEncounter,
} from '../src/index.js';

describe('养成收集趣味升级：先天特性 / 江湖微奇遇与声望光环 / 战场宿命对话', () => {
  it('招降先天特性应正确生效于属性管线，合魄升星应择优传承更稀有特性', () => {
    const state = createNewGameState('测试少侠', 'warrior');
    const plain = instantiateFollower('unit_zhaoyun', 10, '测试招降');
    const prodigy = instantiateFollower('unit_zhaoyun', 10, '测试招降', undefined, 'destiny_prodigy');

    const baseStats = computeUnitStatsInGame(state, plain);
    const prodigyStats = computeUnitStatsInGame(state, prodigy);
    expect(prodigyStats.atk).toBeGreaterThan(baseStats.atk);
    expect(prodigyStats.maxHp).toBeGreaterThan(baseStats.maxHp);
    expect(prodigyStats.spd).toBeGreaterThan(baseStats.spd);

    // 放入名册：主力无特性、素材带金色【天命奇才】 -> 合魄后主力应传承【天命奇才】
    state.roster.push(plain, prodigy);
    const fused = fuseDuplicateUnit(state, plain.uid, prodigy.uid);
    expect(fused.ok).toBe(true);
    const upgraded = fused.state.roster.find((u) => u.uid === plain.uid);
    expect(upgraded?.star).toBe(1);
    expect(upgraded?.innateTraitId).toBe('destiny_prodigy');
    expect(fused.message).toContain('天命奇才');

    // 再喂一只低稀有蓝特性素材 -> 绝不应把金色【天命奇才】覆盖降级
    const rareFodder = instantiateFollower('unit_zhaoyun', 10, '测试招降', undefined, 'swift_foot');
    fused.state.roster.push(rareFodder);
    const fusedAgain = fuseDuplicateUnit(fused.state, plain.uid, rareFodder.uid);
    expect(fusedAgain.ok).toBe(true);
    const kept = fusedAgain.state.roster.find((u) => u.uid === plain.uid);
    expect(kept?.innateTraitId).toBe('destiny_prodigy');
  });

  it('rollInnateTrait 按概率分布产出珍品/奇才/天命特性，且战后招降同步返回特性 ID', () => {
    expect(rollInnateTrait(() => 0.05)).toBeUndefined();
    expect(getInnateTraitDef(rollInnateTrait(() => 0.3))?.rarity).toBe('rare');
    expect(getInnateTraitDef(rollInnateTrait(() => 0.75))?.rarity).toBe('epic');
    expect(getInnateTraitDef(rollInnateTrait(() => 0.95))?.rarity).toBe('legendary');

    const state = createNewGameState('捕将少侠', 'ranger');
    const hero = state.roster[0];
    const res = applyBattleVictory(
      state,
      'ch1_stage2',
      {
        gold: 100,
        exp: 80,
        items: [],
        capturedUnits: [{ templateId: 'qingnang_acolyte', name: '青囊药童', level: 2 }],
      },
      state.inventory,
      [{ uid: hero.uid, hp: hero.hp, mp: hero.mp }],
      {},
      () => 0.92,
    );
    expect(res.capturedWithTraits).toHaveLength(1);
    expect(getInnateTraitDef(res.capturedWithTraits[0].innateTraitId)?.rarity).toBe('legendary');
  });

  it('三维声望达到阈值后应自动激活全队常驻侠名光环，且奇遇结算能稳定发放奖励与声望', () => {
    const state = createNewGameState('义薄少侠', 'strategist');
    const hero = state.roster[0];
    const before = computeUnitStatsInGame(state, hero);

    // 主动游历消耗 1 次免费机会
    const triggered = triggerManualEncounter(state, () => 0.1);
    expect(triggered.ok).toBe(true);
    expect(triggered.encounterId).toBeTruthy();
    expect(triggered.state.encounterCharges).toBe(0);

    // 连续校验全部 8 条江湖奇遇的所有选项（及随机分支）均可合法结算且道具 ID 全部真实存在
    let cur = triggered.state;
    for (const enc of JIANGHU_ENCOUNTERS) {
      for (const opt of enc.options) {
        for (const seed of [0.1, 0.5, 0.9]) {
          cur.gold = Math.max(cur.gold, 500);
          const settled = applyEncounterChoice(cur, enc.id, opt.id, () => seed);
          expect(settled.ok).toBe(true);
          expect(settled.epilogue).toBeTruthy();
          cur = settled.state;
        }
      }
    }

    const repInfo = computeReputationBonus(cur.reputation);
    expect(repInfo.totalPct.maxHp + repInfo.totalPct.atk + repInfo.totalPct.maxMp).toBeGreaterThan(0);

    const after = computeUnitStatsInGame(cur, cur.roster[0]);
    expect(after.maxHp).toBeGreaterThanOrEqual(before.maxHp);
    expect(after.maxMp).toBeGreaterThanOrEqual(before.maxMp);

    // 验证新字段能完整经由导入导出与旧存档迁移保持兼容
    const restored = importSaveJson(exportSaveJson(cur));
    expect(restored.recentEncounterIds?.length).toBeGreaterThan(0);
    expect(restored.reputation.benevolence).toBe(cur.reputation.benevolence);
  });

  it('带回气先天特性的武将进战时应保留特性，且宿命阵容开战可匹配对应开场对话气泡', () => {
    const state = createNewGameState('虎牢少侠', 'warrior');
    const gaoshun = instantiateFollower('unit_gaoshun', 10, '招降', undefined, 'qi_flow');
    gaoshun.mp = 0;
    const { state: battle } = createBattle(
      [state.roster[0], gaoshun],
      'hl_stage3_boss',
      state.inventory,
      () => 0.5,
      state.unlockedCodexIds,
      state.reputation,
    );

    const battleGaoshun = battle.units.find((u) => u.uid === gaoshun.uid);
    expect(battleGaoshun?.innateTraitId).toBe('qi_flow');

    const banters = pickBattleOpeningBanter(battle);
    expect(banters.length).toBe(2);
    expect(banters[0].text).toContain('陷阵之志');
    expect(banters[1].text).toContain('方天画戟');
  });
});
