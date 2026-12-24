import type { MentorLetter } from '../types/index.js';

export const MENTOR_LETTERS: MentorLetter[] = [
  {
    id: 'letter_welcome',
    title: '致徒儿：双盗贼用法与开荒锦囊',
    sender: '游侠师父',
    unlockCondition: '拜师即可领取',
    body: [
      '徒儿展信佳：',
      '刚送你的【疾风】与【影刃】虽只是绿林出身，胜在身法极快，【疾风双刺】打前期草寇如砍瓜切菜。记得常回【驿馆】免费休整，血蓝满格再出征。',
      '随信附上一点盘缠与初级招降符，见了顺眼的敌兵或医童，打到残血就试着招降入队吧！',
    ],
    tacticalTip: '小贴士：目标血量越低、且处于眩晕/沉默/画地成牢等异常状态时，招降成功率大幅提升。',
    giftGold: 120,
    giftItems: [
      { itemId: 'jin_chuang_yao', quantity: 3 },
      { itemId: 'chu_ji_zhao_xiang_fu', quantity: 3 },
    ],
  },
  {
    id: 'letter_boss_guide',
    title: '致徒儿：主线 BOSS 大招破解心法',
    sender: '游侠师父',
    unlockCondition: '通关「黄巾斥候营」解锁',
    body: [
      '徒儿进步神速！',
      '越往后走，光靠堆等级硬砍是过不了主线 BOSS 的。像黑风大当家这类强敌，每隔两回合就会【蓄力大招】——一旦让他劈出来，全队非死即残。',
      '去「四方英杰岭」多结交招降魏、蜀、吴、群雄四阵营高手吧！用【封言沉默】断法术蓄力，用【震天眩晕】与【画地成牢】强断物理/法术大招，顺带还能打出破防！',
      '若是面对厚血 BOSS，记得试试【舍命一击】配【回春术】：虽说自己掉血比例比 BOSS 多，但只要队友奶得回来，几轮就能把铁板 BOSS 拆散架！',
    ],
    tacticalTip: '破招口诀：看红光预警 → 控住打断 → 破防窗口丢【舍命一击】 → 奶妈/金疮药迅速抬血。',
    giftGold: 150,
    giftItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
      { itemId: 'da_huan_dan', quantity: 2 },
    ],
  },
  {
    id: 'letter_market_warning',
    title: '致徒儿：江湖险恶，逛集市切莫大意',
    sender: '游侠师父',
    unlockCondition: '随时可读',
    body: [
      '听说近来集市混进了个叫“钱多宝”的滑头，专爱在标题里把数量多写一个零，坑那些一眼扫过去就着急付款的新人。',
      '为师当年也见过不少热血少年吃这种暗亏，花光零花钱买回一堆教训，气得连江湖都不想闯了。',
      '如今集市已装了【防骗核对红警】，你逛集市时若是撞见他，不妨帮大伙儿当众揭穿他！',
    ],
    tacticalTip: '去【集市】仔细查看标红警报的摊位，点击「当众揭穿」即可触发隐藏剧情与丰厚谢礼！',
    giftGold: 50,
  },
];
