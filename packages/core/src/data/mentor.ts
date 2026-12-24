import type { MentorLetter } from '../types/index.js';

/**
 * 官方/系统攻略传书与阶段补给（统一由「江湖百晓生 / 驿馆飞鸽」署名）。
 * 与新手村隐藏奇遇中的“无名侠客”彻底分离，保留那份转身离去的珍贵留白。
 */
export const MENTOR_LETTERS: MentorLetter[] = [
  {
    id: 'letter_welcome',
    title: '江湖百晓生 · 乱世开荒锦囊',
    sender: '江湖百晓生',
    unlockCondition: '初入江湖即可领取',
    body: [
      '少侠展信佳：',
      '初出新手村孤身闯荡不易，城郊草寇人多势众，切记善用绝技与金疮药，切忌一味平砍硬拼。若一时受挫也莫灰心，乱世之中自有奇遇相逢。',
      '驿馆随时可免费休整回满血蓝；随信附上些许行军盘缠、初级招降符与武学残页，见了心仪的敌将不妨打至残血招降入麾！',
    ],
    tacticalTip: '小贴士：敌方血量越低、且处于眩晕/沉默/画地成牢等控制状态时，招降成功率大幅提升。',
    giftGold: 120,
    giftItems: [
      { itemId: 'jin_chuang_yao', quantity: 3 },
      { itemId: 'chu_ji_zhao_xiang_fu', quantity: 3 },
      { itemId: 'wu_xue_can_ye', quantity: 2 },
    ],
  },
  {
    id: 'letter_boss_guide',
    title: '驿馆密报 · 主线 BOSS 大招破招心法',
    sender: '官府驿馆',
    unlockCondition: '通关「黄巾斥候营」解锁',
    body: [
      '捷报已至，少侠战绩斐然！',
      '往后各城池的守关 BOSS 皆怀有毁天灭地的【蓄力大招】，光靠堆等级硬扛极易覆灭。务必集齐魏、蜀、吴、群雄四阵营高手：以【封言沉默】断法术蓄力，以【震天眩晕】与【画地成牢】强断物理/法术大招并打出破防！',
      '面对高血 BOSS，经典打法是【舍命一击】配【回春术 / 青囊济世】：虽说自身扣血比例高于 BOSS，但只要治疗稳住血线，便是破坚利器！',
    ],
    tacticalTip: '破招口诀：配战靴抢先手 → 看红光预警控住打断 → 破防窗口丢【舍命一击】 → 奶妈及时抬血。',
    giftGold: 150,
    giftItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
      { itemId: 'da_huan_dan', quantity: 2 },
    ],
  },
  {
    id: 'letter_market_warning',
    title: '集市巡检公告 · 严防标题党虚标数量',
    sender: '集市巡检司',
    unlockCondition: '随时可读',
    body: [
      '近来自由集市混入一名叫“钱多宝”的奸商，专爱在摊位招牌上把数量多写一个零，哄骗一眼扫过去便急忙付款的少年侠客。',
      '巡检司已在集市全面加装【防骗核对红警】，凡标题声称数量与实得数量不符者皆会亮起红警并弹窗核对。少侠逛集市若撞见此獠，不妨当众【揭穿】以领赏银！',
    ],
    tacticalTip: '自由集市预留给未来玩家交易；日常批量扫货丹药与当地装备，可在当前城池的【城池商铺】一站购齐！',
    giftGold: 50,
  },
];
