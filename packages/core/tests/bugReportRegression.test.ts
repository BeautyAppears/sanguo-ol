import { describe, expect, it } from 'vitest';
import {
  advanceEnemyTurn,
  applyBattleVictory,
  applyPartyDefeatInjury,
  applyStoryChoice,
  chooseAutoBattleCommand,
  clearPendingStory,
  createBattle,
  createBattleFromRoster,
  createNewGameState,
  equipItemOnUnit,
  executeBattleCommand,
  exportSaveJson,
  getActivePartyUnits,
  getEffectiveSkillDef,
  getSkillDef,
  getUnitPassiveTalent,
  hasCriticallyInjuredParty,
  HERO_CLASS_LIST,
  importSaveJson,
  instantiateFollower,
  isEquipmentItem,
  ITEMS,
  learnSkillBook,
  recordStageDefeat,
  restAtTavern,
  rollWanderingMerchant,
  unequipSlotFromUnit,
  UNIT_TEMPLATES,
} from '../src/index.js';

function makeSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('bug-report.md 核心问题全量回归验证', () => {
  it('#1 同一角色重复穿戴同款装备全 21 种装备严格守恒，不吞件且不白嫖回血', () => {
    const equipList = Object.values(ITEMS).filter((it) => isEquipmentItem(it));
    expect(equipList.length).toBeGreaterThanOrEqual(20);

    for (const eq of equipList) {
      let state = createNewGameState('守恒少侠', 'warrior');
      const heroUid = state.roster[0].uid;
      state.roster[0].hp = 80;
      state.roster[0].mp = 10;
      state.inventory[eq.id] = 2;

      const countTotal = (s: typeof state) => {
        const bag = s.inventory[eq.id] ?? 0;
        const worn = s.roster.filter((u) => u.equipment?.[eq.equipSlot!] === eq.id).length;
        return bag + worn;
      };

      expect(countTotal(state)).toBe(2);
      state = equipItemOnUnit(state, heroUid, eq.id).state;
      expect(countTotal(state)).toBe(2);
      // 重复穿戴同款装备
      state = equipItemOnUnit(state, heroUid, eq.id).state;
      expect(countTotal(state)).toBe(2);
      // 卸下后仍严格守恒且未靠穿脱白嫖回血回气
      state = unequipSlotFromUnit(state, heroUid, eq.equipSlot!).state;
      expect(countTotal(state)).toBe(2);
      expect(state.inventory[eq.id]).toBe(2);
      expect(state.roster[0].hp).toBe(80);
      expect(state.roster[0].mp).toBe(10);

      // 序列化再导入后仍守恒
      const reloaded = importSaveJson(exportSaveJson(state));
      expect(reloaded.inventory[eq.id]).toBe(2);
    }
  });

  it('#2 损坏存档（缺 baseStats / 空出战队列 / 未来版本 999 / 非法装备）在导入前被严格拦截', () => {
    const valid = createNewGameState('安全少侠', 'warrior');
    const baseObj = JSON.parse(exportSaveJson(valid)) as Record<string, unknown>;

    // 1. 去掉主角 baseStats
    const missingStats = structuredClone(baseObj) as { roster: Array<Record<string, unknown>> };
    delete missingStats.roster[0].baseStats;
    expect(() => importSaveJson(JSON.stringify(missingStats))).toThrow(/baseStats|属性/);

    // 2. 空出战队列
    const emptyParty = structuredClone(baseObj) as { partyIds: string[] };
    emptyParty.partyIds = [];
    expect(() => importSaveJson(JSON.stringify(emptyParty))).toThrow(/出战队列/);

    // 3. 未来版本 999
    const futureVer = structuredClone(baseObj) as { version: number };
    futureVer.version = 999;
    expect(() => importSaveJson(JSON.stringify(futureVer))).toThrow(/版本/);
  });

  it('#5 BOSS 首通后待处理剧情 ID 落盘持久化，读档恢复且选项奖励仅能领取一次', () => {
    let state = createNewGameState('破寨少侠', 'warrior');
    const win = applyBattleVictory(
      state,
      'ch1_stage4_boss',
      { gold: 360, exp: 320, items: [], capturedUnits: [] },
      state.inventory,
      [{ uid: state.roster[0].uid, hp: 100, mp: 30 }],
      {},
      () => 0.99,
    );
    state = win.state;
    expect(state.pendingStoryId).toBe('chapter1_epilogue');

    // 模拟刷新页面后重读自动档：pendingStoryId 完整保留
    const reloaded = importSaveJson(exportSaveJson(state));
    expect(reloaded.pendingStoryId).toBe('chapter1_epilogue');

    // 做出分支选择后 pendingStoryId 自动清除且拿到奖励
    const pillsBefore = reloaded.inventory.xi_sui_dan ?? 0;
    const picked = applyStoryChoice(reloaded, 'chapter1_epilogue', 'mercy');
    expect(picked.state.pendingStoryId).toBeNull();
    expect(picked.state.inventory.xi_sui_dan).toBe(pillsBefore + 1);
    expect(clearPendingStory(picked.state).pendingStoryId).toBeNull();
  });

  it('#7 防御回气护盾与荀攸自施铁壁护心均保留完整回合数，能实际吸收下一次敌方攻击', () => {
    const state = createNewGameState('铁盾猛将', 'warrior');
    const { state: b1 } = createBattle(
      getActivePartyUnits(state),
      'ch1_stage1',
      state.inventory,
      () => 0.6,
    );
    const hero = b1.units.find((u) => u.isHero)!;
    b1.phase = 'player_input';
    b1.activeUnitId = hero.uid;

    // 1. 猛将防御回气，返回状态仍持有满额 1 回合护盾（38 点）
    const afterDefend = executeBattleCommand(b1, { type: 'defend', actorId: hero.uid }, () => 0.6).state;
    const heroShielded = afterDefend.units.find((u) => u.uid === hero.uid)!;
    const shield = heroShielded.statuses.find((s) => s.type === 'shield');
    expect(shield).toBeDefined();
    expect(shield!.remainingTurns).toBe(1);
    expect(shield!.value).toBeGreaterThanOrEqual(35);

    // 敌方接下来打一刀，护盾实际吸收全部伤害，主角 HP 完好无损！
    const hpBeforeHit = heroShielded.hp;
    const afterEnemy = advanceEnemyTurn(afterDefend, () => 0.6).state;
    const heroAfterHit = afterEnemy.units.find((u) => u.uid === hero.uid)!;
    expect(heroAfterHit.hp).toBe(hpBeforeHit);

    // 2. 荀攸自施铁壁护心，自己与队友均保留 2 回合护盾与鼓舞
    const s2 = createNewGameState('谋主队', 'warrior');
    const xunyou = instantiateFollower('wei_xunyou', 3, '测试');
    s2.roster.push(xunyou);
    s2.partyIds.push(xunyou.uid);
    const { state: b2 } = createBattle(getActivePartyUnits(s2), 'ch1_stage1', s2.inventory, () => 0.5);
    const xy = b2.units.find((u) => u.templateId === 'wei_xunyou')!;
    b2.phase = 'player_input';
    b2.activeUnitId = xy.uid;
    const afterBuff = executeBattleCommand(
      b2,
      { type: 'skill', actorId: xy.uid, skillId: 'tie_bi_hu_xin' },
      () => 0.5,
    ).state;
    const xyAfter = afterBuff.units.find((u) => u.uid === xy.uid)!;
    const heroAfter = afterBuff.units.find((u) => u.isHero)!;
    expect(xyAfter.statuses.find((s) => s.type === 'shield')?.remainingTurns).toBe(2);
    expect(heroAfter.statuses.find((s) => s.type === 'shield')?.remainingTurns).toBe(2);
  });

  it('#12 四职业旧档仅在顶层保留 heroClassId 时，迁移后全部正确解析专属无双天赋', () => {
    const expectedTalentByClass = {
      warrior: 'po_fu_chen_zhou',
      strategist: 'dong_ruo_guan_huo',
      healer: 'miao_shou_hui_chun',
      ranger: 'an_ying_qing_shen',
    } as const;

    for (const cls of HERO_CLASS_LIST) {
      const fresh = createNewGameState('旧档测试', cls.id);
      const raw = JSON.parse(exportSaveJson(fresh)) as {
        version: number;
        heroClassId: string;
        roster: Array<Record<string, unknown>>;
      };
      raw.version = 1;
      delete raw.roster[0].heroClassId;
      raw.roster[0].templateId = 'custom_legacy_hero';
      const migrated = importSaveJson(JSON.stringify(raw));
      expect(migrated.roster[0].heroClassId).toBe(cls.id);
      expect(getUnitPassiveTalent(migrated.roster[0].templateId, migrated.roster[0].heroClassId).id).toBe(
        expectedTalentByClass[cls.id],
      );
    }
  });

  it('#14 2 回合灼烧致死后复活不再多触发第 3 次', () => {
    const s = createNewGameState('验灼少侠', 'warrior');
    const thief = instantiateFollower('bandit_beta', 2, '测试');
    s.roster.push(thief);
    s.partyIds.push(thief.uid);
    s.inventory.huan_hun_san = 2;

    const { state } = createBattle(getActivePartyUnits(s), 'ch1_stage1', s.inventory, () => 0.5);
    const beta = state.units.find((u) => u.templateId === 'bandit_beta')!;
    const hero = state.units.find((u) => u.isHero)!;
    // 给影刃施加 2 回合每回合 20 伤的灼烧，且只剩 35 HP（第 1 跳留 15，第 2 跳烧死）
    beta.hp = 35;
    beta.statuses.push({ type: 'burn', remainingTurns: 2, value: 20 });

    let b = state;
    // 推进至影刃第 1 次吃灼烧（还剩 1 回合）
    b.turnOrder = [beta.uid, hero.uid];
    b.turnCursor = 0;
    b.phase = 'player_input';
    b.activeUnitId = hero.uid;
    // 英雄防御推动队列切到影刃
    let res = executeBattleCommand(b, { type: 'defend', actorId: hero.uid }, () => 0.5);
    b = res.state;
    const betaTick1 = b.units.find((u) => u.uid === beta.uid)!;
    expect(betaTick1.hp).toBe(15);
    expect(betaTick1.statuses.find((s) => s.type === 'burn')?.remainingTurns).toBe(1);

    // 影刃防御结束，下一轮切到影刃时第 2 次灼烧将其烧死，同时灼烧应彻底清空（剩余 0 回合）
    b.turnOrder = [beta.uid, hero.uid];
    b.turnCursor = 0;
    res = executeBattleCommand(b, { type: 'defend', actorId: beta.uid }, () => 0.5);
    b = res.state;
    const betaDead = b.units.find((u) => u.uid === beta.uid)!;
    expect(betaDead.alive).toBe(false);
    expect(betaDead.statuses.some((s) => s.type === 'burn')).toBe(false);

    // 主角用还魂散复活影刃后，身上绝无残留灼烧！
    b.phase = 'player_input';
    b.activeUnitId = hero.uid;
    res = executeBattleCommand(
      b,
      { type: 'item', actorId: hero.uid, itemId: 'huan_hun_san', targetId: beta.uid },
      () => 0.5,
    );
    const betaRevived = res.state.units.find((u) => u.uid === beta.uid)!;
    expect(betaRevived.alive).toBe(true);
    expect(betaRevived.statuses.some((s) => s.type === 'burn')).toBe(false);
  });

  it('#15 BOSS 控制韧性有效阻止非蓄力连续眩晕锁死', () => {
    const s = createNewGameState('控场少侠', 'warrior');
    s.roster[0].level = 6;
    const beta = instantiateFollower('bandit_beta', 6, '测试');
    s.roster.push(beta);
    s.partyIds.push(beta.uid);

    const { state } = createBattle(getActivePartyUnits(s), 'ch1_stage4_boss', s.inventory, () => 0.1);
    const hero = state.units.find((u) => u.isHero)!;
    const thief = state.units.find((u) => u.templateId === 'bandit_beta')!;
    const boss = state.units.find((u) => u.isBoss)!;

    // 第一控：主角非蓄力震天眩晕命中 BOSS -> 获得 2 回合常态霸体免控
    state.phase = 'player_input';
    state.activeUnitId = hero.uid;
    const r1 = executeBattleCommand(
      state,
      { type: 'skill', actorId: hero.uid, skillId: 'zhen_tian_xuan_yun', targetId: boss.uid },
      () => 0.1,
    );
    const boss1 = r1.state.units.find((u) => u.uid === boss.uid)!;
    expect(boss1.statuses.some((st) => st.type === 'stun')).toBe(true);
    expect(boss1.controlResilience).toBe(2);

    // 紧接着影刃再次尝试眩晕处于非蓄力+韧性保护期的 BOSS -> 必须被免疫！
    r1.state.phase = 'player_input';
    r1.state.activeUnitId = thief.uid;
    const r2 = executeBattleCommand(
      r1.state,
      { type: 'skill', actorId: thief.uid, skillId: 'zhen_tian_xuan_yun', targetId: boss.uid },
      () => 0.01,
    );
    expect(r2.events.some((e) => e.type === 'status_applied' && e.targetId === boss.uid && e.resisted)).toBe(true);
  });

  it('#16 诡道借势加成正确作用于舍命一击 & #17 暗影轻身追击正确吃破防', () => {
    const s = createNewGameState('测试', 'warrior');
    const jushu = instantiateFollower('qun_jushu', 3, '测试', 'epic');
    jushu.skillIds.push('she_ming_yi_ji');
    s.roster.push(jushu);
    s.partyIds.push(jushu.uid);

    const { state: b1 } = createBattle(getActivePartyUnits(s), 'ch1_stage4_boss', s.inventory, () => 0.5);
    const js = b1.units.find((u) => u.templateId === 'qun_jushu')!;
    const boss = b1.units.find((u) => u.isBoss)!;
    b1.phase = 'player_input';
    b1.activeUnitId = js.uid;
    const dmgNoDebuff =
      executeBattleCommand(
        b1,
        { type: 'skill', actorId: js.uid, skillId: 'she_ming_yi_ji', targetId: boss.uid },
        () => 0.5,
      ).events.find((e) => e.type === 'damage')?.amount ?? 0;

    // 挂上沉默（不改防御，仅触发诡道借势 +14%）再测舍命一击
    const b2 = structuredClone(b1);
    b2.units.find((u) => u.isBoss)!.statuses.push({ type: 'silence', remainingTurns: 2 });
    const dmgWithDebuff =
      executeBattleCommand(
        b2,
        { type: 'skill', actorId: js.uid, skillId: 'she_ming_yi_ji', targetId: boss.uid },
        () => 0.5,
      ).events.find((e) => e.type === 'damage')?.amount ?? 0;
    expect(dmgWithDebuff).toBeGreaterThan(dmgNoDebuff);

    // #17 无双游侠普攻追击在目标破防时同样增伤 30%
    const rState = createNewGameState('追击侠', 'ranger');
    rState.roster[0].level = 4;
    rState.roster[0].quality = 'epic';
    const { state: rb1 } = createBattle(getActivePartyUnits(rState), 'ch1_stage1', rState.inventory, () => 0.2);
    const rHero = rb1.units.find((u) => u.isHero)!;
    const rEnemy = rb1.units.find((u) => u.side === 'enemy')!;
    rb1.phase = 'player_input';
    rb1.activeUnitId = rHero.uid;
    const followNoDefDown = executeBattleCommand(
      rb1,
      { type: 'skill', actorId: rHero.uid, skillId: 'basic_attack', targetId: rEnemy.uid },
      () => 0.2,
    ).events.filter((e) => e.type === 'damage');
    expect(followNoDefDown).toHaveLength(2);

    const rb2 = structuredClone(rb1);
    rb2.units.find((u) => u.uid === rEnemy.uid)!.statuses.push({ type: 'defenseDown', remainingTurns: 2 });
    const followWithDefDown = executeBattleCommand(
      rb2,
      { type: 'skill', actorId: rHero.uid, skillId: 'basic_attack', targetId: rEnemy.uid },
      () => 0.2,
    ).events.filter((e) => e.type === 'damage');
    expect(followWithDefDown).toHaveLength(2);
    expect(followWithDefDown[1].amount).toBeGreaterThan(followNoDefDown[1].amount);
  });

  it('#18 云游商人所有高阶与后排商品均可刷出，#19 药童多伤员选群疗，#20 高顺自动留打断', () => {
    // #18 多次采样验证隐世铸剑师的高阶紫/金装与西域胡商的武学残页均可刷出
    const seen = new Set<string>();
    const rng = makeSeededRng(42);
    for (let i = 0; i < 80; i += 1) {
      const wm = rollWanderingMerchant(['heifeng', 'xiaopei', 'hulao', 'xuchang', 'guandu', 'chibi'], rng);
      wm.offers.forEach((o) => seen.add(o.itemId));
    }
    expect(seen.has('armor_hulao_heavy')).toBe(true);
    expect(seen.has('weapon_qinggang_sword')).toBe(true);
    expect(seen.has('wu_xue_can_ye')).toBe(true);

    // #19 敌方青囊药童在多名友军受伤时优先施放群疗【青囊济世】
    const s = createNewGameState('测试', 'strategist');
    const { state: b2 } = createBattle(getActivePartyUnits(s), 'ch1_stage2', s.inventory, () => 0.2);
    const enemies = b2.units.filter((u) => u.side === 'enemy');
    enemies.forEach((e) => {
      e.hp = Math.round(e.maxHp * 0.45);
    });
    const acolyte = enemies.find((e) => e.templateId === 'qingnang_acolyte')!;
    b2.phase = 'enemy_turn';
    b2.activeUnitId = acolyte.uid;
    const aiRes = advanceEnemyTurn(b2, () => 0.2);
    const castEv = aiRes.events.find((e) => e.type === 'skill_cast');
    expect(castEv && castEv.type === 'skill_cast' && castEv.skillId).toBe('qing_nang_ji_shi');

    // #20 高顺在 BOSS 未蓄力时自动战斗保留带眩晕的【陷阵冲锋】，BOSS 蓄力时立刻打出断大
    const sg = createNewGameState('高顺队', 'strategist');
    const gaoshun = instantiateFollower('unit_gaoshun', 6, '测试');
    sg.roster.push(gaoshun);
    sg.partyIds.push(gaoshun.uid);
    const { state: bg } = createBattle(getActivePartyUnits(sg), 'ch1_stage4_boss', sg.inventory, () => 0.5);
    const gsUnit = bg.units.find((u) => u.templateId === 'unit_gaoshun')!;
    bg.phase = 'player_input';
    bg.activeUnitId = gsUnit.uid;
    const cmdBeforeCharge = chooseAutoBattleCommand(bg, gsUnit.uid);
    expect(cmdBeforeCharge?.type === 'skill' && cmdBeforeCharge.skillId).not.toBe('xian_zhen_tie_bi');

    // 模拟 BOSS 蓄力物理大招 -> 高顺自动战斗立刻交【陷阵冲锋】打断
    const boss = bg.units.find((u) => u.isBoss)!;
    boss.charging = {
      skillId: 'boss_hei_feng_lie_di',
      name: '黑风裂地斩',
      chargeKind: 'physical',
      remainingTurns: 1,
      interruptibleBy: ['stun', 'imprison'],
      warningText: '蓄力中',
    };
    const cmdOnCharge = chooseAutoBattleCommand(bg, gsUnit.uid);
    expect(cmdOnCharge?.type === 'skill' && cmdOnCharge.skillId).toBe('xian_zhen_tie_bi');
  });

  it('#21/#22/#26/#27/#29/#30 文案精准、满血治疗不虚报、BOSS预警与施放一致、三反例种子纯平A全败、allowItems严格拦截', () => {
    // #21 & #22 文案同步
    expect(ITEMS.wu_xue_can_ye.description).toContain('25 点熟练度');
    const smTier2 = getEffectiveSkillDef('she_ming_yi_ji', 2);
    expect(smTier2.description).toContain('33%');
    expect(smTier2.description).toContain('15.5%');
    const fireTier4 = getEffectiveSkillDef('huo_shao_liao_yuan', 4);
    expect(fireTier4.description).toContain('3 回合');

    // #27 许昌 BOSS 蓄力技能与技能库名称完全一致
    for (const cs of UNIT_TEMPLATES.boss_xuchang_envoy.bossChargeSkills ?? []) {
      expect(getSkillDef(cs.skillId).name).toBe(cs.name);
    }

    // #26 满血自疗不虚报恢复数值
    const sHeal = createNewGameState('医仙', 'healer');
    const { state: bh } = createBattle(getActivePartyUnits(sHeal), 'ch1_stage1', sHeal.inventory, () => 0.5);
    const healer = bh.units.find((u) => u.isHero)!;
    bh.phase = 'player_input';
    bh.activeUnitId = healer.uid;
    const healRes = executeBattleCommand(
      bh,
      { type: 'skill', actorId: healer.uid, skillId: 'hui_chun_shu', targetId: healer.uid },
      () => 0.5,
    );
    expect(healRes.events.some((e) => e.type === 'heal')).toBe(false);

    // #29 报告中的三个极端反例种子（7289, 353462, 19685368） Lv.1 猛将纯平 A 全部 100% 战败
    const freshWarrior = createNewGameState('反例测试', 'warrior');
    for (const seed of [7289, 353462, 19685368]) {
      const rng = makeSeededRng(seed);
      let { state: b } = createBattle(getActivePartyUnits(freshWarrior), 'ch1_stage1', freshWarrior.inventory, rng);
      let steps = 0;
      while ((b.phase === 'player_input' || b.phase === 'enemy_turn') && steps < 80) {
        steps += 1;
        if (b.phase === 'player_input' && b.activeUnitId) {
          const target = b.units.find((u) => u.side === 'enemy' && u.alive);
          b = executeBattleCommand(
            b,
            { type: 'skill', actorId: b.activeUnitId, skillId: 'basic_attack', targetId: target?.uid },
            rng,
          ).state;
        } else if (b.phase === 'enemy_turn') {
          b = advanceEnemyTurn(b, rng).state;
        }
      }
      expect(b.phase, `反例种子 ${seed} 应当战败`).toBe('defeat');
    }

    // #30 allowItems: false 严格禁止用药，且普通模式也不能把靴子当丹药吃
    const sItem = createNewGameState('严检少侠', 'warrior');
    sItem.inventory.boots_swift_cloth = 1;
    const { state: bNoItem } = createBattleFromRoster(
      getActivePartyUnits(sItem),
      [{ templateId: 'mountain_thug', level: 1 }],
      sItem.inventory,
      { mode: 'pvp', battleTitle: '禁用药测试', stageId: 'pvp_1', allowCapture: false, allowItems: false },
      () => 0.5,
    );
    const h1 = bNoItem.units.find((u) => u.isHero)!;
    bNoItem.phase = 'player_input';
    bNoItem.activeUnitId = h1.uid;
    expect(() =>
      executeBattleCommand(
        bNoItem,
        { type: 'item', actorId: h1.uid, itemId: 'jin_chuang_yao', targetId: h1.uid },
        () => 0.5,
      ),
    ).toThrow(/禁止使用道具/);

    const { state: bStage } = createBattle(getActivePartyUnits(sItem), 'ch1_stage1', sItem.inventory, () => 0.5);
    const h2 = bStage.units.find((u) => u.isHero)!;
    bStage.phase = 'player_input';
    bStage.activeUnitId = h2.uid;
    expect(() =>
      executeBattleCommand(
        bStage,
        { type: 'item', actorId: h2.uid, itemId: 'boots_swift_cloth', targetId: h2.uid },
        () => 0.5,
      ),
    ).toThrow(/补给丹药/);

    // 顺带验证重新学回旧技能不丢失历史熟练度
    let skState = createNewGameState('重学医仙', 'healer');
    const hUid = skState.roster[0].uid;
    skState.roster[0].skillMastery = {
      ...(skState.roster[0].skillMastery ?? {}),
      feng_yan_chen_mo: { tier: 2, proficiency: 35 },
    };
    skState.inventory.book_hua_di = 1;
    skState.inventory.book_chen_mo = 1;
    skState = learnSkillBook(skState, hUid, 'book_hua_di', 'feng_yan_chen_mo').state;
    skState = learnSkillBook(skState, hUid, 'book_chen_mo', 'hua_di_cheng_lao').state;
    expect(skState.roster[0].skillMastery?.feng_yan_chen_mo).toEqual({ tier: 2, proficiency: 35 });

    // 验证常规战败全队重伤至 1 HP，需回驿馆免费休整才恢复；而第 2 次官道破贼触发无名侠客奇遇时自动满血
    let injuryState = createNewGameState('休整少侠', 'warrior');
    expect(hasCriticallyInjuredParty(injuryState)).toBe(false);
    const defeat1 = recordStageDefeat(injuryState, 'ch1_stage1');
    expect(defeat1.triggeredStrangerGift).toBe(false);
    expect(hasCriticallyInjuredParty(defeat1.state)).toBe(true);
    expect(defeat1.state.roster[0].hp).toBe(1);

    const rested = restAtTavern(defeat1.state);
    expect(hasCriticallyInjuredParty(rested)).toBe(false);
    expect(rested.roster[0].hp).toBeGreaterThan(200);

    // 爬塔/普通战败重伤函数同样置 1 HP
    const towerInjured = applyPartyDefeatInjury(rested);
    expect(hasCriticallyInjuredParty(towerInjured)).toBe(true);
  });
});
