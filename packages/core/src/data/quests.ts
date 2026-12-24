import type { RegionId, SideQuestDef } from '../types/index.js';

/** 四大城池专属支线任务 / 悬赏告示（串联刷怪、招降、洗髓、防骗彩蛋与装备养成） */
export const SIDE_QUESTS: SideQuestDef[] = [
  // === 黑风山麓支线 ===
  {
    id: 'quest_hf_clear_road',
    regionId: 'heifeng',
    title: '官道悬赏 · 扫清毛贼',
    giver: '驿馆掌柜',
    description: '官道草寇屡剿不绝，请少侠携双盗贼累计扫荡「官道破贼」2 次（可开自动打怪轻松完成）！',
    goalType: 'clear_stage_count',
    targetStageId: 'ch1_stage1',
    targetCount: 2,
    rewardGold: 160,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 2 },
      { itemId: 'helmet_cloth_cap', quantity: 1 },
    ],
  },
  {
    id: 'quest_hf_capture',
    regionId: 'heifeng',
    title: '招贤纳士 · 战阵收徒',
    giver: '游侠师父',
    description: '乱世单打独斗难成气候！在任意战斗中累计成功【招降】2 名敌方随从入麾。',
    goalType: 'capture_count',
    targetCount: 2,
    rewardGold: 220,
    rewardItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
      { itemId: 'bracer_dragon_iron', quantity: 1 },
    ],
  },
  {
    id: 'quest_hf_refine',
    regionId: 'heifeng',
    title: '脱胎换骨 · 初试洗髓',
    giver: '炼丹道长',
    description: '前往【驿馆】→「洗髓升品」，用洗髓丹成功提升任意角色（主角或盗贼皆可）品质 1 次！',
    goalType: 'refine_count',
    targetCount: 1,
    rewardGold: 200,
    rewardItems: [{ itemId: 'xi_sui_dan', quantity: 3 }],
    rewardTitle: '洗髓初成',
  },
  {
    id: 'quest_hf_scam',
    regionId: 'heifeng',
    title: '江湖义举 · 识破标题党',
    giver: '集市巡检',
    description: '前往【集市】找出虚标十倍数量的黑心摊主钱多宝，点击【揭穿！】替少年守住辛苦钱。',
    goalType: 'expose_scam',
    targetCount: 1,
    rewardGold: 120,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 2 },
      { itemId: 'boots_wind_leather', quantity: 1 },
    ],
  },

  // === 小沛城支线 ===
  {
    id: 'quest_xp_patrol',
    regionId: 'xiaopei',
    title: '小沛除害 · 寻回锻造图',
    giver: '小沛老铁匠',
    description: '城郊贼兵抢走了祖传铁甲图谱！累计清剿「小沛城郊」2 次帮老铁匠夺回图谱。',
    goalType: 'clear_stage_count',
    targetStageId: 'xp_stage1',
    targetCount: 2,
    rewardGold: 320,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 3 },
      { itemId: 'helmet_purple_crown', quantity: 1 },
    ],
  },
  {
    id: 'quest_xp_gaoshun',
    regionId: 'xiaopei',
    title: '徐州铁壁 · 切磋陷阵营',
    giver: '徐州校尉',
    description: '累计攻破「陷阵营前哨」2 次（顺路备好玄光招降符收服高顺更是血赚！）。',
    goalType: 'clear_stage_count',
    targetStageId: 'xp_stage2',
    targetCount: 2,
    rewardGold: 380,
    rewardItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
      { itemId: 'boots_cloud_rider', quantity: 1 },
    ],
    rewardTitle: '小沛义士',
  },

  // === 虎牢关支线 ===
  {
    id: 'quest_hl_medic',
    regionId: 'hulao',
    title: '关前救急 · 护送青囊药车',
    giver: '随军医官',
    description: '西凉铁骑封锁了汜水粮道，请累计击败「汜水关前哨」2 次打通救护通道。',
    goalType: 'clear_stage_count',
    targetStageId: 'hl_stage1',
    targetCount: 2,
    rewardGold: 480,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 4 },
      { itemId: 'da_huan_dan', quantity: 3 },
    ],
  },
  {
    id: 'quest_hl_refine3',
    regionId: 'hulao',
    title: '虎牢砺剑 · 群英蜕变',
    giver: '游侠师父',
    description: '面对战神吕布前务必夯实根基：累计成功洗髓升品达到 3 次！',
    goalType: 'refine_count',
    targetCount: 3,
    rewardGold: 550,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 4 },
      { itemId: 'bracer_warlord', quantity: 1 },
    ],
    rewardTitle: '无双宗师',
  },

  // === 许昌城支线 ===
  {
    id: 'quest_xc_intel',
    regionId: 'xuchang',
    title: '暗探许都 · 追查玉符线索',
    giver: '神秘线人',
    description: '累计胜出「许都演武场」2 次，从曹魏校尉口中探出天命密阁与玄女玉符的下落。',
    goalType: 'clear_stage_count',
    targetStageId: 'xc_stage1',
    targetCount: 2,
    rewardGold: 680,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 5 },
      { itemId: 'boots_chitu_war', quantity: 1 },
    ],
  },
  {
    id: 'quest_xc_boss',
    regionId: 'xuchang',
    title: '天命试炼 · 破局玄女秘使',
    giver: '游侠师父',
    description: '击败许昌终关【许昌·玄女秘使】，集齐半枚九天玉圭，开启通往九天玄女终章之门！',
    goalType: 'clear_region_boss',
    targetStageId: 'xc_stage3_boss',
    targetCount: 1,
    rewardGold: 1200,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 6 },
      { itemId: 'weapon_qinggang_sword', quantity: 1 },
    ],
    rewardTitle: '天命破局者',
  },
];

export function getSideQuestsByRegion(regionId: RegionId): SideQuestDef[] {
  return SIDE_QUESTS.filter((q) => q.regionId === regionId);
}
