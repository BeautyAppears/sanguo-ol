import type { BattleState } from '../types/index.js';

export interface OpeningBanterLine {
  unitUid: string;
  text: string;
  delayMs: number;
}

/**
 * 为当前战场挑选 1~2 句三国宿命开场对话气泡（绝不阻塞玩家操作）：
 * 优先匹配名将宿命对峙，其次展示 BOSS 霸气叫阵或招牌随从互动，让战场鲜活有趣。
 */
export function pickBattleOpeningBanter(state: BattleState): OpeningBanterLine[] {
  const allies = state.units.filter((u) => u.side === 'ally' && u.alive);
  const enemies = state.units.filter((u) => u.side === 'enemy' && u.alive);
  if (allies.length === 0 || enemies.length === 0) return [];

  const findAlly = (tplId: string) => allies.find((u) => u.templateId === tplId);
  const findEnemy = (tplId: string) => enemies.find((u) => u.templateId === tplId);
  const boss = enemies.find((u) => u.isBoss);

  // 1. 终章：直面九天玄女
  const xuannv = findEnemy('boss_jiutian_xuannv');
  if (xuannv) {
    const wolong = findAlly('unit_wolong');
    const hero = allies.find((u) => u.isHero) ?? allies[0];
    const speaker = wolong ?? hero;
    return [
      { unitUid: xuannv.uid, text: '踏过九州烽火，让我看看你们守护的故梦。', delayMs: 220 },
      {
        unitUid: speaker.uid,
        text: wolong ? '天命虽高，亮愿随少侠一试星河！' : '一路同行至此，绝不退半步！',
        delayMs: 1100,
      },
    ];
  }

  // 2. 高顺 vs 吕布残影（陷阵营昔日主从宿命对决）
  const gaoshun = findAlly('unit_gaoshun');
  const lvbu = findEnemy('boss_lvbu_shadow');
  if (gaoshun && lvbu) {
    return [
      { unitUid: gaoshun.uid, text: '陷阵之志，有死无生——温侯，请赐教！', delayMs: 220 },
      { unitUid: lvbu.uid, text: '高顺！你的盾还接得住方天画戟么！', delayMs: 1150 },
    ];
  }

  // 3. 周瑜 vs 曹魏水师都督（赤壁火攻名场面）
  const zhouyu = findAlly('unit_zhouyu');
  const admiral = findEnemy('boss_caowei_admiral');
  if (zhouyu && admiral) {
    return [
      { unitUid: zhouyu.uid, text: '东风已起，今夜便请都督赏一场赤壁火海！', delayMs: 220 },
      { unitUid: admiral.uid, text: '江东小儿休得狂妄，水师列阵！', delayMs: 1150 },
    ];
  }

  // 4. 卧龙 + 周瑜 同阵（赤壁双雄斗嘴）
  const wolong = findAlly('unit_wolong');
  if (wolong && zhouyu) {
    return [
      { unitUid: wolong.uid, text: '公瑾只管放火，破阵锁敌交由亮来！', delayMs: 260 },
      { unitUid: zhouyu.uid, text: '正合我意，莫让孔明抢了头功！', delayMs: 1150 },
    ];
  }

  // 5. 赵云登场对阵强敌/BOSS
  const zhaoyun = findAlly('unit_zhaoyun');
  if (zhaoyun && boss) {
    return [
      { unitUid: zhaoyun.uid, text: '常山赵子龙在此，何人敢上前一战！', delayMs: 240 },
      { unitUid: boss.uid, text: '好一员银枪猛将，接我一招试试！', delayMs: 1150 },
    ];
  }

  // 6. 新手村双盗贼（疾风 + 影刃）同阵出击
  const alpha = findAlly('bandit_alpha');
  const beta = findAlly('bandit_beta');
  if (alpha && beta) {
    return [
      { unitUid: alpha.uid, text: '按恩公教的套路，先手抢攻！', delayMs: 260 },
      { unitUid: beta.uid, text: '放心，看准时机控住对面！', delayMs: 1050 },
    ];
  }

  // 7. 兜底：各章 BOSS 霸气开场叫阵
  if (boss) {
    const bossLines: Record<string, string> = {
      boss_heifeng_lord: '敢闯黑风寨？小心我蓄力一斧劈翻你们！',
      boss_jiling: '淮南纪灵在此，三尖刀下不留无名之辈！',
      boss_lvbu_shadow: '人中吕布，马中赤兔——谁敢接我无双画戟！',
      boss_xuchang_envoy: '许都密令不容窥探，全军封锁退路！',
      boss_yanliang: '河北颜良在此，中原群雄谁堪一合！',
      boss_caowei_admiral: '铁索连舟稳如泰山，岂惧尔等鼠辈！',
      boss_jingxiang_general: '荆襄重镇岂容尔等轻入，迎敌！',
      boss_wuzhang_demon: '星河倒悬，凡尘蝼蚁安敢直视天裂！',
    };
    const text = bossLines[boss.templateId] ?? '既敢前来挑战，便亮出你们的真本事吧！';
    return [{ unitUid: boss.uid, text, delayMs: 260 }];
  }

  return [];
}
