import { describe, expect, it } from 'vitest';
import {
  applyBattleVictory,
  claimMentorLetterGift,
  completePrologueAndAdopt,
  createNewGameState,
  equipItemOnUnit,
  evaluateListingFraud,
  exportSaveJson,
  exposeScamMerchant,
  importSaveJson,
  learnSkillBook,
  parseDeclaredQuantity,
  purchaseMarketListing,
  restAtTavern,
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
    const benchRes = togglePartyMember(state, banditUid);
    expect(benchRes.state.partyIds).not.toContain(banditUid);

    // 存档序列化与反序列化
    const exported = exportSaveJson(benchRes.state);
    const imported = importSaveJson(exported);
    expect(imported.playerName).toBe('江东铁骑');
    expect(imported.roster).toHaveLength(4);
  });
});
