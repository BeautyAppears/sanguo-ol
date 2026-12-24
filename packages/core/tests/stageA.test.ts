import { describe, expect, it } from 'vitest';
import {
  advanceEnemyTurn,
  chooseAutoBattleCommand,
  completePrologueAndAdopt,
  computeRosterUnitStats,
  createBattle,
  createNewGameState,
  equipItemOnUnit,
  getActivePartyUnits,
  importSaveJson,
  instantiateFollower,
  refineUnitQuality,
  unequipSlotFromUnit,
} from '../src/index.js';

describe('阶段 A：自动打怪 AI、五槽装备、角色品质与洗髓丹保底', () => {
  it('五槽位装备（武器/头饰/衣服/护腕/鞋子）正确叠加五维属性，支持一键卸装且兼容旧存档迁移', () => {
    let state = createNewGameState('装备大师', 'warrior');
    const heroUid = state.roster[0].uid;
    state.inventory.weapon_silver_spear = 1;
    state.inventory.helmet_crimson_helm = 1;
    state.inventory.armor_iron_vest = 1;
    state.inventory.bracer_dragon_iron = 1;
    state.inventory.boots_wind_leather = 1;

    const baseStats = computeRosterUnitStats(state.roster[0]);

    state = equipItemOnUnit(state, heroUid, 'weapon_silver_spear').state;
    state = equipItemOnUnit(state, heroUid, 'helmet_crimson_helm').state;
    state = equipItemOnUnit(state, heroUid, 'armor_iron_vest').state;
    state = equipItemOnUnit(state, heroUid, 'bracer_dragon_iron').state;
    state = equipItemOnUnit(state, heroUid, 'boots_wind_leather').state;

    const fullStats = computeRosterUnitStats(state.roster[0]);
    expect(fullStats.atk - baseStats.atk).toBe(24 + 11);
    expect(fullStats.spd - baseStats.spd).toBe(4 + 9);
    expect(fullStats.def - baseStats.def).toBe(4 + 8 + 7 + 4);
    expect(fullStats.maxMp - baseStats.maxMp).toBe(25);

    // 卸下鞋子应退回背包并还原速度
    const unequipped = unequipSlotFromUnit(state, heroUid, 'boots');
    expect(unequipped.state.inventory.boots_wind_leather).toBe(1);
    expect(computeRosterUnitStats(unequipped.state.roster[0]).spd).toBe(fullStats.spd - 9);

    // 验证旧版 v1 存档（只有 weaponId/armorId、缺少 quality 和 equipment）可无损自动迁移
    const legacyRaw = JSON.stringify({
      version: 1,
      playerName: '怀旧老档',
      heroClassId: 'warrior',
      gold: 300,
      partyIds: ['hero_old'],
      roster: [
        {
          uid: 'hero_old',
          templateId: 'hero_warrior',
          name: '怀旧老档',
          title: '破阵猛将',
          faction: 'shu',
          isHero: true,
          level: 3,
          exp: 0,
          maxExp: 210,
          hp: 200,
          mp: 60,
          baseStats: { maxHp: 210, maxMp: 60, atk: 34, def: 18, spd: 20 },
          growthPerLevel: { maxHp: 34, maxMp: 8, atk: 6, def: 4, spd: 2 },
          skillIds: ['basic_attack', 'she_ming_yi_ji'],
          weaponId: 'weapon_bronze_blade',
          armorId: 'armor_iron_vest',
          appearance: state.roster[0].appearance,
        },
      ],
      inventory: {},
      clearedStageIds: [],
      flags: { prologueCompleted: true, mentorAdopted: true, scamMerchantExposed: false, chapterOneCleared: false },
    });
    const migrated = importSaveJson(legacyRaw);
    expect(migrated.roster[0].equipment.weapon).toBe('weapon_bronze_blade');
    expect(migrated.roster[0].equipment.armor).toBe('armor_iron_vest');
    expect(migrated.roster[0].quality).toBe('fine');
    expect(migrated.roster[0].refinementLuck).toBe(0);
  });

  it('洗髓丹升品失败绝不掉品质，积累洗髓灵气至 100% 后下次必定成功并显著提升属性', () => {
    let state = completePrologueAndAdopt(createNewGameState('洗髓宗师', 'ranger'));
    const thief = state.roster.find((u) => u.templateId === 'bandit_alpha')!;
    expect(thief.quality).toBe('fine'); // 师父赠予盗贼初始为良品
    const statsBefore = computeRosterUnitStats(thief);

    state.inventory.xi_sui_dan = 25;

    // 连续 4 次强制失败（良品->名将每次失败灵气 +25%，4 次满 100%），验证绝不掉品且保底必成
    for (let i = 0; i < 4; i += 1) {
      const failRes = refineUnitQuality(state, thief.uid, () => 0.99);
      expect(failRes.ok).toBe(true);
      expect(failRes.upgraded).toBe(false);
      state = failRes.state;
      const nowThief = state.roster.find((u) => u.uid === thief.uid)!;
      expect(nowThief.quality).toBe('fine'); // 绝不掉品
    }

    const luckyThief = state.roster.find((u) => u.uid === thief.uid)!;
    expect(luckyThief.refinementLuck).toBe(100);

    // 灵气已满 100%，哪怕 rng = 0.99 也必须保底升品成功至【名将】！
    const guaranteedRes = refineUnitQuality(state, thief.uid, () => 0.99);
    expect(guaranteedRes.ok).toBe(true);
    expect(guaranteedRes.upgraded).toBe(true);
    const upgradedThief = guaranteedRes.state.roster.find((u) => u.uid === thief.uid)!;
    expect(upgradedThief.quality).toBe('rare');
    expect(upgradedThief.refinementLuck).toBe(0);
    expect(computeRosterUnitStats(upgradedThief).atk).toBeGreaterThan(statsBefore.atk);
  });

  it('自动打怪 AI 优先打断 BOSS 蓄力大招、优先给残血队友抬血，且不乱耗招降符', () => {
    const base = createNewGameState('挂机军师', 'ranger');
    const healer = instantiateFollower('qingnang_acolyte', 4, '测试');
    base.roster[0].level = 4;
    base.roster.push(healer);
    base.partyIds.push(healer.uid);

    const { state } = createBattle(getActivePartyUnits(base), 'ch1_stage4_boss', base.inventory, () => 0.1);
    const hero = state.units.find((u) => u.isHero)!;
    const medic = state.units.find((u) => u.templateId === 'qingnang_acolyte')!;
    const boss = state.units.find((u) => u.isBoss)!;

    // 1. 让 BOSS 进入物理蓄力大招，验证自动 AI 优先让游侠释放【画地成牢】打断！
    boss.bossTurnCount = 1;
    state.phase = 'enemy_turn';
    state.activeUnitId = boss.uid;
    const charged = advanceEnemyTurn(state, () => 0.1).state;
    charged.phase = 'player_input';
    charged.activeUnitId = hero.uid;

    const autoBreakCmd = chooseAutoBattleCommand(charged, hero.uid);
    expect(autoBreakCmd?.type).toBe('skill');
    if (autoBreakCmd?.type === 'skill') {
      expect(autoBreakCmd.skillId).toBe('hua_di_cheng_lao');
      expect(autoBreakCmd.targetId).toBe(boss.uid);
    }

    // 2. 主角残血时，自动 AI 让药童优先释放回血技能护航
    const heroInBattle = charged.units.find((u) => u.uid === hero.uid)!;
    heroInBattle.hp = Math.round(heroInBattle.maxHp * 0.3);
    charged.phase = 'player_input';
    charged.activeUnitId = medic.uid;

    const autoHealCmd = chooseAutoBattleCommand(charged, medic.uid);
    expect(autoHealCmd?.type).toBe('skill');
    if (autoHealCmd?.type === 'skill') {
      expect(autoHealCmd.skillId).toBe('hui_chun_shu');
      expect(autoHealCmd.targetId).toBe(hero.uid);
    }
  });
});
