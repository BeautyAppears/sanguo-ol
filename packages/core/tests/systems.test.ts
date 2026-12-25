import { describe, expect, it } from 'vitest';
import {
  accumulateAutoTowerRun,
  ALL_STAGES,
  applyBattleVictory,
  applyTowerVictory,
  claimMentorLetterGift,
  completePrologueAndAdopt,
  computeActivePartyBonds,
  computeUnitStatsInGame,
  createBattle,
  createNewGameState,
  dismissFollower,
  equipItemOnUnit,
  evaluateListingFraud,
  exportSaveJson,
  exposeScamMerchant,
  fuseDuplicateUnit,
  getActivePartyUnits,
  hasCriticallyInjuredParty,
  importSaveJson,
  instantiateFollower,
  learnSkillBook,
  markStorySeen,
  movePartyMember,
  parseDeclaredQuantity,
  purchaseMarketListing,
  restAtTavern,
  STORY_SCENES,
  swapPartySlots,
  togglePartyMember,
} from '../src/index.js';

describe('城镇系统、师徒与集市防骗检测', () => {
  it('序章拜师后自动赠予两名绿林盗贼随从并编入出战队列', () => {
    const fresh = createNewGameState('青春少侠', 'warrior');
    expect(fresh.roster).toHaveLength(1);
    expect(fresh.partyIds).toHaveLength(1);

    const adopted = completePrologueAndAdopt(fresh);
    expect(adopted.flags.mentorAdopted).toBe(true);
    expect(adopted.roster).toHaveLength(3);
    expect(adopted.partyIds).toHaveLength(3);
    expect(adopted.roster.some((u) => u.templateId === 'bandit_alpha')).toBe(true);
    expect(adopted.roster.some((u) => u.templateId === 'bandit_beta')).toBe(true);
  });

  it('集市防骗引擎精准检出“少一个数量级”的黑心标题党摊位，并支持当众揭穿彩蛋', () => {
    expect(parseDeclaredQuantity('【急退游甩卖】精炼金疮药×100 亏本处理！')).toBe(100);
    expect(parseDeclaredQuantity('上品丹药 50颗 低价出')).toBe(50);

    const state = completePrologueAndAdopt(createNewGameState('明察少侠', 'strategist'));
    const scamListing = state.marketListings.find((l) => l.isScamEasterEgg)!;
    expect(scamListing).toBeDefined();

    const alert = evaluateListingFraud(scamListing);
    expect(alert.level).toBe('danger');
    expect(alert.declaredQuantity).toBe(100);
    expect(alert.actualQuantity).toBe(10);
    expect(alert.reasons.some((r) => r.includes('缩水 10 倍'))).toBe(true);

    // 诚实摊位应为安全
    const fairListing = state.marketListings.find((l) => !l.isScamEasterEgg)!;
    expect(evaluateListingFraud(fairListing).level).toBe('safe');

    // 当众揭穿黑心摊主钱多宝，获得称号与谢礼
    const goldBefore = state.gold;
    const exposed = exposeScamMerchant(state, scamListing.id);
    expect(exposed.ok).toBe(true);
    expect(exposed.state.flags.scamMerchantExposed).toBe(true);
    expect(exposed.state.titles).toContain('明察秋毫');
    expect(exposed.state.gold).toBe(goldBefore + 150);
    expect(exposed.state.inventory.zhong_ji_zhao_xiang_fu).toBe(1);

    // 查封后不可再购买
    const buyBlocked = purchaseMarketListing(exposed.state, scamListing.id);
    expect(buyBlocked.ok).toBe(false);
  });

  it('驿馆支持休整回满、上下阵切换、装备武器与研习技能书，且支持 JSON 导入导出存档', () => {
    let state = completePrologueAndAdopt(createNewGameState('江东铁骑', 'healer'));
    const heroUid = state.roster[0].uid;
    const banditUid = state.roster[1].uid;

    // 领取师父首封书信赠礼
    const letterRes = claimMentorLetterGift(state, 'letter_welcome');
    expect(letterRes.ok).toBe(true);
    state = letterRes.state;
    expect(state.gold).toBeGreaterThan(250);

    // 战斗胜利结算：升级 + 招降名将自动上阵
    const winRes = applyBattleVictory(
      state,
      'ch1_stage1',
      {
        gold: 100,
        exp: 120,
        items: [
          { itemId: 'weapon_bronze_blade', quantity: 1 },
          { itemId: 'book_hua_di', quantity: 1 },
        ],
        capturedUnits: [{ templateId: 'wei_xunyou', level: 2, name: '荀攸·谋主' }],
      },
      state.inventory,
      [{ uid: heroUid, hp: 20, mp: 5 }],
    );
    state = winRes.state;
    expect(winRes.firstClear).toBe(true);
    expect(winRes.leveledUpNames.length).toBeGreaterThan(0);
    expect(state.partyIds).toHaveLength(4);

    // 驿馆休整回满
    state.roster[0].hp = 10;
    state = restAtTavern(state);
    expect(state.roster[0].hp).toBeGreaterThan(180);

    // 装备武器与研习技能书
    const eqRes = equipItemOnUnit(state, heroUid, 'weapon_bronze_blade');
    state = eqRes.state;
    expect(state.roster[0].weaponId).toBe('weapon_bronze_blade');

    // 医仙自带 3 主动绝技已满 3 槽，指定替换一个旧绝技即可顺利研习新秘卷
    const bookRes = learnSkillBook(state, heroUid, 'book_hua_di', 'feng_yan_chen_mo');
    state = bookRes.state;
    expect(state.roster[0].skillIds).toContain('hua_di_cheng_lao');

    // 下阵随从并校验主角不可离队
    expect(togglePartyMember(state, heroUid).state.partyIds).toContain(heroUid);
    // 调整站位：左移/右移及快速互换（含主角可自由调整到任意 1~4 号位）
    const moved = movePartyMember(state, heroUid, 1);
    expect(moved.ok).toBe(true);
    expect(moved.state.partyIds[1]).toBe(heroUid);
    const swapped = swapPartySlots(moved.state, 0, 3);
    expect(swapped.ok).toBe(true);
    expect(swapped.state.partyIds[0]).toBe(moved.state.partyIds[3]);
    expect(swapped.state.partyIds[3]).toBe(moved.state.partyIds[0]);

    const benchRes = togglePartyMember(state, banditUid);
    expect(benchRes.state.partyIds).not.toContain(banditUid);

    // 存档序列化与反序列化
    const exported = exportSaveJson(benchRes.state);
    const imported = importSaveJson(exported);
    expect(imported.playerName).toBe('江东铁骑');
    expect(imported.roster).toHaveLength(4);
  });

  it('爬塔自动连爬汇总可正确合并多层铜钱/经验/里程碑道具与升级记录，并在随从重伤时触发安全停爬', () => {
    let state = completePrologueAndAdopt(createNewGameState('攀塔奇侠', 'warrior'));
    const heroUid = state.roster[0].uid;
    const allyUid = state.roster[1].uid;

    // 连续通关第 4 层与第 5 层（含第 5 层首通里程碑）
    const floor4 = applyTowerVictory(
      state,
      4,
      state.inventory,
      [
        { uid: heroUid, hp: 120, mp: 40 },
        { uid: allyUid, hp: 80, mp: 30 },
      ],
    );
    state = floor4.state;
    expect(hasCriticallyInjuredParty(state)).toBe(false);

    let run = accumulateAutoTowerRun(null, {
      floor: 4,
      gold: floor4.gold,
      exp: floor4.exp,
      items: [{ itemId: 'xi_sui_dan', quantity: 1 }],
      leveledUpNames: ['攀塔奇侠 (Lv.2)'],
      masteryNotes: ['攀塔奇侠·破甲斩(可突破!)'],
    });

    const floor5 = applyTowerVictory(
      state,
      5,
      state.inventory,
      [
        { uid: heroUid, hp: 110, mp: 35 },
        // 模拟随从在第 5 层阵亡，结算后保留 1 HP，需触发重伤停爬保护
        { uid: allyUid, hp: 1, mp: 0 },
      ],
    );
    state = floor5.state;
    expect(state.tower.highestFloor).toBe(5);
    expect(floor5.milestoneItems.some((it) => it.itemId === 'xi_sui_dan')).toBe(true);
    // 升过级会回满血，故若未升级应被重伤保护拦截；直接校验显式重伤状态
    state.roster.find((u) => u.uid === allyUid)!.hp = 1;
    expect(hasCriticallyInjuredParty(state)).toBe(true);

    run = accumulateAutoTowerRun(run, {
      floor: 5,
      gold: floor5.gold,
      exp: floor5.exp,
      items: floor5.milestoneItems,
      leveledUpNames: ['攀塔奇侠 (Lv.4)'],
      masteryNotes: ['攀塔奇侠·破甲斩(可突破!)'],
    });

    expect(run.startFloor).toBe(4);
    expect(run.lastClearedFloor).toBe(5);
    expect(run.floorsCleared).toBe(2);
    expect(run.gold).toBe(floor4.gold + floor5.gold);
    expect(run.exp).toBe(floor4.exp + floor5.exp);
    // 洗髓丹跨层合并（1 + 3 = 4）
    const pills = run.items.find((it) => it.itemId === 'xi_sui_dan');
    expect(pills?.quantity).toBe(4);
    // 同一角色跨层升级仅保留最新等级
    expect(run.leveledUpNames).toEqual(['攀塔奇侠 (Lv.4)']);
    // 相同精进提示去重
    expect(run.masteryNotes).toEqual(['攀塔奇侠·破甲斩(可突破!)']);
  });

  it('同名合魄升星、驿馆遣散换资源、名将谱永久加成、本命技能锁定与阵营情缘羁绊全链路生效', () => {
    let state = completePrologueAndAdopt(createNewGameState('羁绊盟主', 'warrior'));
    // 疾风 + 影刃 同阵立即激活【绿林双侠】与【群雄逐鹿(2人)】
    const initialBonds = computeActivePartyBonds(getActivePartyUnits(state)).bonds;
    expect(initialBonds.some((b) => b.id === 'bond_twin_bandits')).toBe(true);
    expect(initialBonds.some((b) => b.id === 'faction_qun_2')).toBe(true);

    // 1. 招降/加入两位周瑜（一位主力、一位寄存素材且穿了青铜刀）
    const zhouyuMain = instantiateFollower('unit_zhouyu', 15, '赤壁招降');
    const zhouyuDupe = instantiateFollower('unit_zhouyu', 12, '赤壁招降');
    zhouyuDupe.equipment.weapon = 'weapon_bronze_blade';
    state.roster.push(zhouyuMain, zhouyuDupe);
    state.partyIds.push(zhouyuMain.uid);
    state.unlockedCodexIds = [...(state.unlockedCodexIds ?? []), 'unit_zhouyu'];

    const atkBeforeFuse = computeUnitStatsInGame(state, zhouyuMain).atk;
    const fused = fuseDuplicateUnit(state, zhouyuMain.uid, zhouyuDupe.uid);
    expect(fused.ok).toBe(true);
    state = fused.state;
    const mainAfter = state.roster.find((u) => u.uid === zhouyuMain.uid)!;
    expect(mainAfter.star).toBe(1);
    // 素材穿戴的青铜刀自动退回背包
    expect(state.inventory.weapon_bronze_blade).toBe(1);
    expect(computeUnitStatsInGame(state, mainAfter).atk).toBeGreaterThan(atkBeforeFuse);

    // 2. 本命技能锁定：周瑜槽满时尝试替换本命【赤壁连环火】被拒绝，替换非本命【回春术】则允许
    state.inventory.book_hua_di = 2;
    state.inventory.book_chen_mo = 1;
    const learn3 = learnSkillBook(state, zhouyuMain.uid, 'book_chen_mo');
    expect(learn3.ok).toBe(true);
    state = learn3.state;
    const replaceLocked = learnSkillBook(state, zhouyuMain.uid, 'book_hua_di', 'chi_bi_huo_hai');
    expect(replaceLocked.ok).toBe(false);
    expect(replaceLocked.message).toMatch(/本命/);
    const replaceFree = learnSkillBook(state, zhouyuMain.uid, 'book_hua_di', 'hui_chun_shu');
    expect(replaceFree.ok).toBe(true);
    state = replaceFree.state;

    // 3. 驿馆遣散寄存随从换取铜钱/残页/洗髓丹，并永久保留名将谱图鉴点亮
    const extraWolong = instantiateFollower('unit_wolong', 18, '荆襄招降');
    state.roster.push(extraWolong);
    const goldBefore = state.gold;
    const pillsBefore = state.inventory.xi_sui_dan ?? 0;
    const dismissed = dismissFollower(state, extraWolong.uid);
    expect(dismissed.ok).toBe(true);
    state = dismissed.state;
    expect(state.gold).toBeGreaterThan(goldBefore);
    expect(state.inventory.xi_sui_dan).toBeGreaterThan(pillsBefore);
    expect(state.unlockedCodexIds).toContain('unit_wolong');

    // 4. 实战开战正确将星级、羁绊与图鉴属性注入战场五维并写入羁绊开战日志
    const battle = createBattle(
      getActivePartyUnits(state),
      'ch1_stage1',
      state.inventory,
      () => 0.5,
      state.unlockedCodexIds,
    );
    const zhouyuBattle = battle.state.units.find((u) => u.uid === zhouyuMain.uid)!;
    expect(zhouyuBattle.atk).toBe(computeUnitStatsInGame(state, state.roster.find((u) => u.uid === zhouyuMain.uid)!).atk);
    expect(battle.state.logs.some((l) => l.includes('绿林双侠'))).toBe(true);
  });

  it('全九章所有战前对峙与中段奇遇剧情均可精确解析，且已阅览标记持久化防重复弹窗', () => {
    const stagesWithPre = ALL_STAGES.filter((s) => Boolean(s.preStoryId));
    const stagesWithPost = ALL_STAGES.filter((s) => Boolean(s.postStoryId));
    expect(stagesWithPre.length).toBeGreaterThanOrEqual(13);
    expect(stagesWithPost.length).toBe(9);

    for (const st of [...stagesWithPre, ...stagesWithPost]) {
      if (st.preStoryId) {
        const scene = STORY_SCENES[st.preStoryId];
        expect(scene, `缺失战前剧情 ${st.preStoryId}`).toBeDefined();
        expect(scene.lines.length).toBeGreaterThan(0);
      }
      if (st.postStoryId) {
        const scene = STORY_SCENES[st.postStoryId];
        expect(scene, `缺失战后剧情 ${st.postStoryId}`).toBeDefined();
        expect(scene.lines.length).toBeGreaterThan(0);
      }
    }

    let s = createNewGameState('剧情旅人', 'strategist');
    s = markStorySeen(s, 'ch1_boss_pre');
    s = markStorySeen(s, 'ch1_boss_pre');
    expect(s.flags.seenStoryIds).toEqual(['ch1_boss_pre']);
    const reloaded = importSaveJson(exportSaveJson(s));
    expect(reloaded.flags.seenStoryIds).toEqual(['ch1_boss_pre']);
  });
});
