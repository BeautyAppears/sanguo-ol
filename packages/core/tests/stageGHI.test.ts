import { describe, expect, it } from 'vitest';
import {
  advanceEnemyTurn,
  applyStoryChoice,
  applyTowerVictory,
  chooseAutoBattleCommand,
  computeRosterUnitStats,
  createBattle,
  createNewGameState,
  createTowerBattle,
  executeBattleCommand,
  getActivePartyUnits,
  getMaxActiveSkillSlots,
  HERO_CLASS_LIST,
  learnSkillBook,
  recordStageDefeat,
} from '../src/index.js';

/** 确定性线性同余伪随机数，用于多随机种子蒙特卡洛战斗稳定性验证 */
function makeSeededRng(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

describe('阶段 G & H & I：隐藏奇遇数值锁死、无双被动/神品4槽、多分支声望、爬塔试炼', () => {
  it('四大职业 Lv.1 孤身在「官道破贼」纯平 A 100% 战败，但善用绝技+开局金疮药全职业可单挑取胜，触发双盗贼奇遇后则轻松碾压', () => {
    for (const cls of HERO_CLASS_LIST) {
      const fresh = createNewGameState('孤身少侠', cls.id);
      expect(fresh.partyIds).toHaveLength(1);

      // 铁律 1：每职业 30 组不同随机种子（共 120 局），只靠平 A 必须 100% 战败
      for (let seed = 1; seed <= 30; seed += 1) {
        const rng = makeSeededRng(seed * 97 + cls.id.length * 13);
        let { state: battle } = createBattle(
          getActivePartyUnits(fresh),
          'ch1_stage1',
          fresh.inventory,
          rng,
        );

        let steps = 0;
        while ((battle.phase === 'player_input' || battle.phase === 'enemy_turn') && steps < 80) {
          steps += 1;
          if (battle.phase === 'player_input' && battle.activeUnitId) {
            const target = battle.units.find((u) => u.side === 'enemy' && u.alive);
            battle = executeBattleCommand(
              battle,
              { type: 'skill', actorId: battle.activeUnitId, skillId: 'basic_attack', targetId: target?.uid },
              rng,
            ).state;
          } else if (battle.phase === 'enemy_turn') {
            battle = advanceEnemyTurn(battle, rng).state;
          }
        }
        expect(battle.phase, `${cls.name} 纯平A在种子 ${seed} 竟意外赢了`).toBe('defeat');
      }

      // 铁律 2：同一批职业孤身 Lv.1，只要合理使用自身绝技 + 开局自带金疮药回血，每职业 10 局均应能单挑取胜！
      for (let seed = 1; seed <= 10; seed += 1) {
        const rng = makeSeededRng(seed * 53 + cls.id.length * 7);
        let { state: battle } = createBattle(
          getActivePartyUnits(fresh),
          'ch1_stage1',
          fresh.inventory,
          rng,
        );

        let steps = 0;
        while ((battle.phase === 'player_input' || battle.phase === 'enemy_turn') && steps < 100) {
          steps += 1;
          if (battle.phase === 'player_input' && battle.activeUnitId) {
            const actor = battle.units.find((u) => u.uid === battle.activeUnitId)!;
            // 残血（<48%）且有金疮药时立刻嗑药保命，否则走智能技能释放
            if (actor.hp / actor.maxHp < 0.48 && (battle.inventory.jin_chuang_yao ?? 0) > 0) {
              battle = executeBattleCommand(
                battle,
                { type: 'item', actorId: actor.uid, itemId: 'jin_chuang_yao', targetId: actor.uid },
                rng,
              ).state;
            } else {
              const cmd = chooseAutoBattleCommand(battle, actor.uid)!;
              battle = executeBattleCommand(battle, cmd, rng).state;
            }
          } else if (battle.phase === 'enemy_turn') {
            battle = advanceEnemyTurn(battle, rng).state;
          }
        }
        expect(battle.phase, `${cls.name} 用技能+嗑药在种子 ${seed} 没打过`).toBe('victory');
      }
    }

    // 验证连续在「官道破贼」落败 2 次后精准触发【陌路赠贼】隐藏奇遇
    const s0 = createNewGameState('青春少年', 'warrior');
    const fail1 = recordStageDefeat(s0, 'ch1_stage1');
    expect(fail1.triggeredStrangerGift).toBe(false);
    expect(fail1.state.roster).toHaveLength(1);

    const fail2 = recordStageDefeat(fail1.state, 'ch1_stage1');
    expect(fail2.triggeredStrangerGift).toBe(true);
    expect(fail2.state.flags.strangerGiftTriggered).toBe(true);
    expect(fail2.state.roster).toHaveLength(3);
    expect(fail2.state.partyIds).toHaveLength(3);
    expect(fail2.state.titles).toContain('陌路恩情');

    // 第 3 次再战败绝不重复赠送
    const fail3 = recordStageDefeat(fail2.state, 'ch1_stage1');
    expect(fail3.triggeredStrangerGift).toBe(false);
    expect(fail3.state.roster).toHaveLength(3);

    // 拿到双盗贼后，3 人小队正常放技能/自动战斗杀回「官道破贼」应轻松全胜！
    for (let seed = 1; seed <= 10; seed += 1) {
      const rng = makeSeededRng(seed * 131);
      let { state: rematch } = createBattle(
        getActivePartyUnits(fail2.state),
        'ch1_stage1',
        fail2.state.inventory,
        rng,
      );
      let steps = 0;
      while ((rematch.phase === 'player_input' || rematch.phase === 'enemy_turn') && steps < 80) {
        steps += 1;
        if (rematch.phase === 'player_input' && rematch.activeUnitId) {
          const cmd = chooseAutoBattleCommand(rematch, rematch.activeUnitId)!;
          rematch = executeBattleCommand(rematch, cmd, rng).state;
        } else if (rematch.phase === 'enemy_turn') {
          rematch = advanceEnemyTurn(rematch, rng).state;
        }
      }
      expect(rematch.phase).toBe('victory');
    }
  });

  it('无双(紫)觉醒专属被动天赋并提升面板/实战效果，神品(金)解锁第 4 主动绝技槽', () => {
    let state = createNewGameState('神品猛将', 'warrior');
    const hero = state.roster[0];
    // 破阵猛将自带 2 个主动技；再塞 2 本技能书验证 3 槽上限 vs 神品 4 槽解锁
    state.inventory.book_huo_shao = 1;
    state.inventory.book_hua_di = 1;

    // 良品（最多 3 主动槽）：学第 3 个主动技成功
    expect(getMaxActiveSkillSlots(hero.quality)).toBe(3);
    const learn3 = learnSkillBook(state, hero.uid, 'book_huo_shao');
    expect(learn3.ok).toBe(true);
    state = learn3.state;

    // 未达神品时尝试学第 4 个主动技被槽位规则拦截
    const learn4Blocked = learnSkillBook(state, hero.uid, 'book_hua_di');
    expect(learn4Blocked.ok).toBe(false);

    // 晋升【神品】后解锁第 4 主动槽，顺利学到第 4 个绝技！
    state.roster[0].quality = 'legendary';
    expect(getMaxActiveSkillSlots('legendary')).toBe(4);
    const learn4Ok = learnSkillBook(state, hero.uid, 'book_hua_di');
    expect(learn4Ok.ok).toBe(true);
    expect(learn4Ok.state.roster[0].skillIds).toContain('hua_di_cheng_lao');

    // 验证无双被动【暗影轻身】速度 +8% 生效
    const rangerState = createNewGameState('疾风游侠', 'ranger');
    rangerState.roster[0].quality = 'rare';
    const rareSpd = computeRosterUnitStats(rangerState.roster[0]).spd;
    rangerState.roster[0].quality = 'epic';
    const epicSpd = computeRosterUnitStats(rangerState.roster[0]).spd;
    expect(epicSpd).toBeGreaterThan(rareSpd + 3);
  });

  it('多分支剧情记录性格声望与差异奖励且不重复发奖；过关斩将爬塔禁招降并每 5 层首通必产稀缺洗髓丹', () => {
    let state = createNewGameState('抉择少侠', 'strategist');
    const pillsBefore = state.inventory.xi_sui_dan ?? 0;

    // 1. 剧情分支选择：第一章破寨宽宥降卒 -> 仁义 +2 + 洗髓丹×1
    const choiceRes = applyStoryChoice(state, 'chapter1_epilogue', 'mercy');
    expect(choiceRes.ok).toBe(true);
    state = choiceRes.state;
    expect(state.reputation.benevolence).toBe(2);
    expect(state.inventory.xi_sui_dan).toBe(pillsBefore + 1);

    // 重温同一剧情不重复发放洗髓丹
    const repeatChoice = applyStoryChoice(state, 'chapter1_epilogue', 'mercy');
    expect(repeatChoice.state.inventory.xi_sui_dan).toBe(pillsBefore + 1);

    // 2. 爬塔模式验证：mode === 'tower' 且禁招降；第 5 层首通必给稀缺洗髓丹与武学残页
    const towerBattle = createTowerBattle(getActivePartyUnits(state), 5, state.inventory, () => 0.1);
    expect(towerBattle.state.mode).toBe('tower');
    expect(towerBattle.state.allowCapture).toBe(false);
    expect(towerBattle.state.units.filter((u) => u.side === 'enemy')).toHaveLength(3);

    const pillsBeforeTower = state.inventory.xi_sui_dan ?? 0;
    const towerWin = applyTowerVictory(
      state,
      5,
      state.inventory,
      [{ uid: state.roster[0].uid, hp: 100, mp: 40 }],
    );
    expect(towerWin.state.tower.highestFloor).toBe(5);
    expect(towerWin.milestoneItems.some((it) => it.itemId === 'xi_sui_dan')).toBe(true);
    expect(towerWin.state.inventory.xi_sui_dan).toBeGreaterThan(pillsBeforeTower);
  });
});
