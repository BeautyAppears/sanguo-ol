import { describe, expect, it } from 'vitest';
import {
  createBattle,
  createNewGameState,
  executeBattleCommand,
  getBattleItemEffect,
  instantiateFollower,
  ITEMS,
} from '../src/index.js';

function setup() {
  const gs = createNewGameState('主公', 'warrior');
  const healer = instantiateFollower('qingnang_acolyte', 4, '测试');
  const { state } = createBattle(
    [gs.roster[0], healer],
    'ch1_stage4_boss',
    { ...gs.inventory, da_huan_dan: 1 },
  );
  const [hero, actor, guard, boss] = state.units;
  state.phase = 'player_input';
  state.activeUnitId = actor.uid;
  state.turnCursor = state.turnOrder.indexOf(actor.uid) + 1;
  actor.hp = 1;
  hero.hp = hero.maxHp - 50;
  return { state, hero, actor, guard, boss };
}

describe('战斗目标选择', () => {
  it('随从可指定主角用药或治疗，即使自己血量更低', () => {
    const { state, hero, actor } = setup();
    const ids = { actorId: actor.uid, targetId: hero.uid };
    const item = executeBattleCommand(state, { type: 'item', itemId: 'jin_chuang_yao', ...ids });
    expect(item.events).toContainEqual(expect.objectContaining({ type: 'item_used', ...ids, healHp: 50 }));
    expect(item.state.inventory.jin_chuang_yao).toBe(state.inventory.jin_chuang_yao - 1);
    const heal = executeBattleCommand(state, { type: 'skill', skillId: 'hui_chun_shu', ...ids });
    expect(heal.events).toContainEqual(expect.objectContaining({ type: 'heal', ...ids }));
    for (const result of [item, heal]) {
      expect(result.state.units[0].hp).toBe(hero.maxHp);
      expect(result.state.units[1].hp).toBe(1);
    }
  });

  it('可以治疗自己，群疗仍覆盖全部存活友军', () => {
    const { state, actor, hero } = setup();
    const cast = (skillId: string) =>
      executeBattleCommand(state, { type: 'skill', skillId, actorId: actor.uid, targetId: actor.uid })
        .events.find((e) => e.type === 'skill_cast')?.targetIds;
    expect(cast('hui_chun_shu')).toEqual([actor.uid]);
    expect(cast('qing_nang_ji_shi')).toEqual([hero.uid, actor.uid]);
  });

  it('攻击指定敌人，失效或错阵营的单体目标不会被自动替换', () => {
    const { state, actor, hero, guard, boss } = setup();
    const cast = (targetId: string, skillId = 'basic_attack') =>
      executeBattleCommand(state, { type: 'skill', actorId: actor.uid, skillId, targetId });
    expect(cast(boss.uid).events).toContainEqual(
      expect.objectContaining({ type: 'skill_cast', targetIds: [boss.uid] }),
    );
    guard.alive = hero.alive = false;
    guard.hp = hero.hp = 0;
    for (const id of [guard.uid, actor.uid, 'missing']) {
      expect(() => cast(id)).toThrow(/存活的敌人/);
    }
    for (const id of [hero.uid, boss.uid, 'missing']) {
      expect(() => cast(id, 'hui_chun_shu')).toThrow(/存活的友军/);
    }
    expect(state.skillUsageCounts).toEqual({});
  });

  it('阵亡主角只能用还魂散，存活角色不能使用还魂散', () => {
    const { state, hero, actor, guard } = setup();
    hero.hp = 0;
    hero.alive = false;
    const use = (itemId: string, targetId = hero.uid) =>
      executeBattleCommand(state, { type: 'item', actorId: actor.uid, targetId, itemId });
    expect(() => use('jin_chuang_yao')).toThrow(/已阵亡/);
    expect(() => use('huan_hun_san', actor.uid)).toThrow(/仅可复活/);
    expect(() => use('jin_chuang_yao', guard.uid)).toThrow(/友方/);
    const revived = use('huan_hun_san');
    expect(revived.state.units[0]).toMatchObject({ alive: true, hp: 140 });
    expect(revived.state.inventory.huan_hun_san).toBe(0);
  });

  it('满血时只可补缺少的真气，预览与实际一致，完全无效时不消耗丹药', () => {
    const { state, hero, actor } = setup();
    hero.hp = hero.maxHp;
    hero.mp = hero.maxMp - 7;
    const use = (itemId: string) =>
      executeBattleCommand(state, { type: 'item', actorId: actor.uid, targetId: hero.uid, itemId });
    expect(() => use('jin_chuang_yao')).toThrow(/生命已满/);
    const effect = getBattleItemEffect(ITEMS.da_huan_dan, hero);
    expect(effect).toEqual({ healHp: 0, healMp: 7 });
    const restored = use('da_huan_dan');
    expect(restored.events).toContainEqual(expect.objectContaining({ type: 'item_used', ...effect }));
    expect(restored.state.units[0].mp).toBe(hero.maxMp);
    hero.mp = hero.maxMp;
    expect(() => use('da_huan_dan')).toThrow(/生命和真气已满/);
    expect(state.inventory.da_huan_dan).toBe(1);
  });

  it('高血量下大还丹按百分比生效，群体丹药可一键为全队回血并净化负面状态', () => {
    const { state, hero, actor } = setup();
    hero.maxHp = 2000;
    hero.hp = 500;
    hero.maxMp = 400;
    hero.mp = 100;
    actor.maxHp = 1600;
    actor.hp = 400;
    actor.statuses.push({ type: 'burn', remainingTurns: 2, value: 40 });
    state.inventory.da_huan_dan = 1;
    state.inventory.yu_lu_hui_chun = 1;
    state.inventory.tai_yi_qun_xian = 1;

    // 大还丹：2000 * 30% = 600 > 240，400 * 25% = 100 > 45
    expect(getBattleItemEffect(ITEMS.da_huan_dan, hero)).toEqual({ healHp: 600, healMp: 100 });

    // 玉露回春散：群体回血无需 targetId，对两名存活队友同时生效
    const groupRes = executeBattleCommand(state, {
      type: 'item',
      actorId: actor.uid,
      itemId: 'yu_lu_hui_chun',
    });
    expect(groupRes.state.inventory.yu_lu_hui_chun).toBe(0);
    expect(groupRes.state.units[0].hp).toBe(500 + Math.round(2000 * 0.28));
    expect(groupRes.state.units[1].hp).toBe(400 + Math.round(1600 * 0.28));

    // 太乙群仙露：群体回血回气并同步净化灼烧
    const supremeRes = executeBattleCommand(state, {
      type: 'item',
      actorId: actor.uid,
      itemId: 'tai_yi_qun_xian',
    });
    expect(supremeRes.state.units[1].statuses.some((s) => s.type === 'burn')).toBe(false);
    expect(supremeRes.events).toContainEqual(
      expect.objectContaining({ type: 'item_used', targetId: actor.uid, cleansed: true }),
    );
  });
});
