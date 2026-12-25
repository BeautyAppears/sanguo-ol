import { describe, expect, it } from 'vitest';
import {
  advanceEnemyTurn,
  calculateCaptureChance,
  completePrologueAndAdopt,
  createBattle,
  createNewGameState,
  executeBattleCommand,
  getActivePartyUnits,
  instantiateFollower,
  restAtTavern,
} from '../src/index.js';

const deterministicRng = () => 0.1;

describe('核心回合制战斗引擎', () => {
  it('舍命一击按目标最大生命百分比伤敌，自身高比例掉血且保底留 1 点生命，配合回春术可稳步回血', () => {
    const base = createNewGameState('关小羽', 'warrior');
    const healer = instantiateFollower('qingnang_acolyte', 4, '测试');
    base.roster[0].level = 4;
    base.roster.push(healer);
    base.partyIds.push(healer.uid);
    const rested = restAtTavern(base);

    const { state: init } = createBattle(getActivePartyUnits(rested), 'ch1_stage4_boss', rested.inventory, deterministicRng);
    const hero = init.units.find((u) => u.isHero)!;
    const boss = init.units.find((u) => u.isBoss)!;

    // 强制让主角立即行动测试舍命一击
    init.phase = 'player_input';
    init.activeUnitId = hero.uid;
    const heroMaxHp = hero.maxHp;
    const heroHpBefore = hero.hp;
    const bossMaxHp = boss.maxHp;
    const bossHpBefore = boss.hp;

    const res = executeBattleCommand(
      init,
      { type: 'skill', actorId: hero.uid, skillId: 'she_ming_yi_ji', targetId: boss.uid },
      deterministicRng,
    );

    const heroAfter = res.state.units.find((u) => u.uid === hero.uid)!;
    const bossAfter = res.state.units.find((u) => u.uid === boss.uid)!;

    // 自身扣 35% 最大生命，对 BOSS 至少造成 14% 最大生命伤害
    expect(heroHpBefore - heroAfter.hp).toBe(Math.round(heroMaxHp * 0.35));
    expect(bossHpBefore - bossAfter.hp).toBeGreaterThanOrEqual(Math.round(bossMaxHp * 0.14));
    expect(res.events.some((e) => e.type === 'self_damage')).toBe(true);

    // 极端低血量时再次舍命一击应保底留 1 HP，不至于直接自杀
    res.state.phase = 'player_input';
    res.state.activeUnitId = hero.uid;
    heroAfter.hp = 15;
    heroAfter.cooldowns.she_ming_yi_ji = 0;
    const lowHpRes = executeBattleCommand(
      res.state,
      { type: 'skill', actorId: hero.uid, skillId: 'she_ming_yi_ji', targetId: boss.uid },
      deterministicRng,
    );
    const heroSurvive = lowHpRes.state.units.find((u) => u.uid === hero.uid)!;
    expect(heroSurvive.hp).toBe(1);
    expect(heroSurvive.alive).toBe(true);

    // 队友施放回春术成功抬血
    const healerInBattle = lowHpRes.state.units.find((u) => u.templateId === 'qingnang_acolyte')!;
    lowHpRes.state.phase = 'player_input';
    lowHpRes.state.activeUnitId = healerInBattle.uid;
    const healedRes = executeBattleCommand(
      lowHpRes.state,
      { type: 'skill', actorId: healerInBattle.uid, skillId: 'hui_chun_shu', targetId: hero.uid },
      deterministicRng,
    );
    const heroHealed = healedRes.state.units.find((u) => u.uid === hero.uid)!;
    expect(heroHealed.hp).toBeGreaterThan(50);
  });

  it('画地成牢与眩晕可精准打断 BOSS 蓄力大招并附加破防，沉默仅打断法术大招', () => {
    const base = createNewGameState('诸葛小亮', 'ranger');
    const weiAdvisor = instantiateFollower('wei_xunyou', 4, '测试');
    base.roster[0].level = 4;
    base.roster.push(weiAdvisor);
    base.partyIds.push(weiAdvisor.uid);

    const { state } = createBattle(getActivePartyUnits(base), 'ch1_stage4_boss', base.inventory, deterministicRng);
    const hero = state.units.find((u) => u.isHero)!;
    const xunyou = state.units.find((u) => u.templateId === 'wei_xunyou')!;
    const boss = state.units.find((u) => u.isBoss)!;

    // 模拟 BOSS 进入物理蓄力【黑风裂地斩】（只能由眩晕/画地成牢打断）
    boss.bossTurnCount = 1;
    state.phase = 'enemy_turn';
    state.activeUnitId = boss.uid;
    const chargeRes = advanceEnemyTurn(state, deterministicRng);
    const chargingBoss = chargeRes.state.units.find((u) => u.uid === boss.uid)!;
    expect(chargingBoss.charging?.skillId).toBe('boss_hei_feng_lie_di');
    expect(chargeRes.events.some((e) => e.type === 'boss_charge_start')).toBe(true);

    // 用魏国荀攸的【封言沉默】测试：无法打断物理大招
    chargeRes.state.phase = 'player_input';
    chargeRes.state.activeUnitId = xunyou.uid;
    const silenceTry = executeBattleCommand(
      chargeRes.state,
      { type: 'skill', actorId: xunyou.uid, skillId: 'feng_yan_chen_mo', targetId: boss.uid },
      deterministicRng,
    );
    expect(silenceTry.events.some((e) => e.type === 'boss_interrupted')).toBe(false);
    expect(silenceTry.state.units.find((u) => u.uid === boss.uid)!.charging).toBeDefined();

    // 主角游侠施放【画地成牢】：精准打断物理大招并令 BOSS 破防！
    silenceTry.state.phase = 'player_input';
    silenceTry.state.activeUnitId = hero.uid;
    const breakRes = executeBattleCommand(
      silenceTry.state,
      { type: 'skill', actorId: hero.uid, skillId: 'hua_di_cheng_lao', targetId: boss.uid },
      deterministicRng,
    );
    const brokenBoss = breakRes.state.units.find((u) => u.uid === boss.uid)!;
    expect(breakRes.events.some((e) => e.type === 'boss_interrupted')).toBe(true);
    expect(brokenBoss.charging).toBeUndefined();
    expect(brokenBoss.statuses.some((s) => s.type === 'defenseDown')).toBe(true);
    expect(brokenBoss.controlResilience).toBe(1);

    // 模拟下一次 BOSS 进入法术蓄力【太平焚天咒】（韧性归零后可被【封言沉默】精准打断）
    brokenBoss.controlResilience = 0;
    brokenBoss.bossTurnCount = 3;
    brokenBoss.statuses = [];
    breakRes.state.phase = 'enemy_turn';
    breakRes.state.activeUnitId = boss.uid;
    const magicCharge = advanceEnemyTurn(breakRes.state, deterministicRng);
    expect(magicCharge.state.units.find((u) => u.uid === boss.uid)!.charging?.skillId).toBe(
      'boss_tai_ping_fen_tian',
    );

    const xunyouReady = magicCharge.state.units.find((u) => u.templateId === 'wei_xunyou')!;
    xunyouReady.cooldowns.feng_yan_chen_mo = 0;
    xunyouReady.mp = xunyouReady.maxMp;
    magicCharge.state.phase = 'player_input';
    magicCharge.state.activeUnitId = xunyouReady.uid;
    const silenceBreak = executeBattleCommand(
      magicCharge.state,
      { type: 'skill', actorId: xunyouReady.uid, skillId: 'feng_yan_chen_mo', targetId: boss.uid },
      deterministicRng,
    );
    expect(silenceBreak.events.some((e) => e.type === 'boss_interrupted')).toBe(true);
    expect(silenceBreak.state.units.find((u) => u.uid === boss.uid)!.charging).toBeUndefined();
  });

  it('火烧燎原可群体伤害并附加灼烧持续掉血，沉默会封禁非普攻技能', () => {
    const base = completePrologueAndAdopt(createNewGameState('周小瑜', 'strategist'));
    const { state } = createBattle(getActivePartyUnits(base), 'ch1_stage1', base.inventory, deterministicRng);
    const hero = state.units.find((u) => u.isHero)!;
    state.phase = 'player_input';
    state.activeUnitId = hero.uid;

    const res = executeBattleCommand(
      state,
      { type: 'skill', actorId: hero.uid, skillId: 'huo_shao_liao_yuan' },
      deterministicRng,
    );
    const enemies = res.state.units.filter((u) => u.side === 'enemy');
    expect(enemies.every((e) => e.hp < e.maxHp)).toBe(true);
    expect(enemies.some((e) => e.statuses.some((s) => s.type === 'burn'))).toBe(true);

    // 验证沉默封锁绝技
    const heroNow = res.state.units.find((u) => u.uid === hero.uid)!;
    heroNow.statuses.push({ type: 'silence', remainingTurns: 2 });
    heroNow.cooldowns.huo_shao_liao_yuan = 0;
    res.state.phase = 'player_input';
    res.state.activeUnitId = hero.uid;
    expect(() =>
      executeBattleCommand(
        res.state,
        { type: 'skill', actorId: hero.uid, skillId: 'huo_shao_liao_yuan' },
        deterministicRng,
      ),
    ).toThrow(/沉默/);
  });

  it('残血与控制状态及招降符能显著提高招降成功率，招降成功后计入战果，大 BOSS 不可招降', () => {
    const base = completePrologueAndAdopt(createNewGameState('刘小备', 'warrior'));
    const { state } = createBattle(getActivePartyUnits(base), 'ch1_stage2', base.inventory, deterministicRng);
    const hero = state.units.find((u) => u.isHero)!;
    const acolyte = state.units.find((u) => u.templateId === 'qingnang_acolyte')!;

    const fullHpChance = calculateCaptureChance(acolyte);
    acolyte.hp = Math.round(acolyte.maxHp * 0.2);
    acolyte.statuses.push({ type: 'stun', remainingTurns: 1 });
    const boostedChance = calculateCaptureChance(acolyte, 'chu_ji_zhao_xiang_fu');

    expect(boostedChance).toBe(0.95);
    expect(boostedChance).toBeGreaterThan(fullHpChance + 0.4);

    state.phase = 'player_input';
    state.activeUnitId = hero.uid;
    const capRes = executeBattleCommand(
      state,
      { type: 'capture', actorId: hero.uid, targetId: acolyte.uid, itemId: 'chu_ji_zhao_xiang_fu' },
      deterministicRng,
    );
    expect(capRes.state.capturedTemplates.some((c) => c.templateId === 'qingnang_acolyte')).toBe(true);
    expect(capRes.state.units.find((u) => u.uid === acolyte.uid)!.alive).toBe(false);
    expect(capRes.state.inventory.chu_ji_zhao_xiang_fu).toBe(base.inventory.chu_ji_zhao_xiang_fu - 1);

    // 验证主线大 BOSS 不可招降
    const bossBattle = createBattle(getActivePartyUnits(base), 'ch1_stage4_boss', base.inventory, deterministicRng);
    const boss = bossBattle.state.units.find((u) => u.isBoss)!;
    expect(calculateCaptureChance(boss, 'zhong_ji_zhao_xiang_fu')).toBe(0);
  });

  it('高章 BOSS 与护卫血量比例健康，常态硬控触发 2 回合霸体免控，严重越级舍命一击受平滑压制', () => {
    const base = createNewGameState('测试侠客', 'warrior');
    const advisor = instantiateFollower('wei_xunyou', 20, '测试');
    base.roster[0].level = 20;
    base.roster.push(advisor);
    base.partyIds.push(advisor.uid);
    const rested = restAtTavern(base);

    const { state } = createBattle(getActivePartyUnits(rested), 'jt_stage3_boss', rested.inventory, deterministicRng);
    const hero = state.units.find((u) => u.isHero)!;
    const xunyou = state.units.find((u) => u.templateId === 'wei_xunyou')!;
    const xuannv = state.units.find((u) => u.isBoss)!;
    const guard = state.units.find((u) => u.side === 'enemy' && !u.isBoss)!;

    // 1. 终章 BOSS 与护卫血量比控制在 2.5~4.5 倍区间，消除 14 倍断层
    const hpRatio = xuannv.maxHp / guard.maxHp;
    expect(hpRatio).toBeGreaterThanOrEqual(2.5);
    expect(hpRatio).toBeLessThanOrEqual(4.5);

    // 2. 非蓄力常态沉默命中 BOSS 后立刻获得 2 回合霸体免控，防止无限车轮控死
    state.phase = 'player_input';
    state.activeUnitId = xunyou.uid;
    const silenceRes = executeBattleCommand(
      state,
      { type: 'skill', actorId: xunyou.uid, skillId: 'feng_yan_chen_mo', targetId: xuannv.uid },
      deterministicRng,
    );
    const bossAfterSilence = silenceRes.state.units.find((u) => u.uid === xuannv.uid)!;
    expect(bossAfterSilence.controlResilience).toBe(2);

    // 3. Lv.20 严重越级（跨 18 级）打 Lv.38 玄女时，舍命一击受到跨级衰减，不再无上限打穿 14% 满额比例
    silenceRes.state.phase = 'player_input';
    silenceRes.state.activeUnitId = hero.uid;
    const bossHpBefore = bossAfterSilence.hp;
    const sacRes = executeBattleCommand(
      silenceRes.state,
      { type: 'skill', actorId: hero.uid, skillId: 'she_ming_yi_ji', targetId: xuannv.uid },
      deterministicRng,
    );
    const bossHpAfter = sacRes.state.units.find((u) => u.uid === xuannv.uid)!.hp;
    expect(bossHpBefore - bossHpAfter).toBeLessThan(Math.round(xuannv.maxHp * 0.14));
  });
});
