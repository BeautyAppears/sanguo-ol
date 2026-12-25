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
    giver: '江湖百晓生',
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
    giver: '驿馆教头',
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
    title: '暗探许都 · 追查古匣线索',
    giver: '神秘线人',
    description: '累计胜出「许都演武场」2 次，从曹魏校尉口中探出许昌密阁与上古青铜匣的下落。',
    goalType: 'clear_stage_count',
    targetStageId: 'xc_stage1',
    targetCount: 2,
    rewardGold: 680,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 4 },
      { itemId: 'boots_chitu_war', quantity: 1 },
    ],
  },
  {
    id: 'quest_xc_boss',
    regionId: 'xuchang',
    title: '权谋试炼 · 破局许都监军',
    giver: '江湖百晓生',
    description: '击败第四章守关强敌【司马暗卫·许都监军】，夺回官渡布防密报！',
    goalType: 'clear_region_boss',
    targetStageId: 'xc_stage3_boss',
    targetCount: 1,
    rewardGold: 1200,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 5 },
      { itemId: 'helmet_wolong_crown', quantity: 1 },
    ],
    rewardTitle: '许都破局者',
  },

  // === 第五章 · 官渡古营支线 ===
  {
    id: 'quest_gd_wuchao',
    regionId: 'guandu',
    title: '火烧乌巢 · 断敌粮草',
    giver: '曹营斥候',
    description: '累计奇袭胜出「夜袭乌巢」2 次，彻底烧毁袁军后方屯粮！',
    goalType: 'clear_stage_count',
    targetStageId: 'gd_stage2',
    targetCount: 2,
    rewardGold: 880,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 4 },
      { itemId: 'wu_xue_can_ye', quantity: 4 },
    ],
  },
  {
    id: 'quest_gd_yanliang',
    regionId: 'guandu',
    title: '官渡扬威 · 力挫颜良',
    giver: '江湖百晓生',
    description: '击败第五章守关强敌【颜良·河北上将】，夺下官渡决胜军功！',
    goalType: 'clear_region_boss',
    targetStageId: 'gd_stage3_boss',
    targetCount: 1,
    rewardGold: 1200,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 5 },
      { itemId: 'weapon_fangtian_halberd', quantity: 1 },
    ],
    rewardTitle: '官渡破军',
  },

  // === 第六章 · 赤壁古渡支线 ===
  {
    id: 'quest_cb_zhouyu',
    regionId: 'chibi',
    title: '江东论火 · 结交美周郎',
    giver: '江东老船夫',
    description: '累计切磋胜出「三江口水寨」2 次（别忘了带玄光招降符收服无双名将周瑜！）。',
    goalType: 'clear_stage_count',
    targetStageId: 'cb_stage1',
    targetCount: 2,
    rewardGold: 1100,
    rewardItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 3 },
      { itemId: 'xi_sui_dan', quantity: 4 },
    ],
  },
  {
    id: 'quest_cb_boss',
    regionId: 'chibi',
    title: '借东风 · 赤壁大捷',
    giver: '吴军都督府',
    description: '击败第六章守关强敌【曹魏水师都督】，焚尽连环楼船！',
    goalType: 'clear_region_boss',
    targetStageId: 'cb_stage3_boss',
    targetCount: 1,
    rewardGold: 1500,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 6 },
      { itemId: 'weapon_qinggang_sword', quantity: 1 },
    ],
    rewardTitle: '赤壁借风',
  },

  // === 第七章 · 荆襄古郡支线 ===
  {
    id: 'quest_jx_changban',
    regionId: 'jingxiang',
    title: '常山龙胆 · 长坂再战',
    giver: '荆州乡老',
    description: '累计胜出「长坂坡 · 白马银枪」2 次，向白马银枪赵子龙讨教绝世枪法！',
    goalType: 'clear_stage_count',
    targetStageId: 'jx_stage1',
    targetCount: 2,
    rewardGold: 1350,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 5 },
      { itemId: 'bracer_dragon_cloud', quantity: 1 },
    ],
  },
  {
    id: 'quest_jx_boss',
    regionId: 'jingxiang',
    title: '破锁樊城 · 威震荆襄',
    giver: '江湖百晓生',
    description: '击败第七章守关强敌【荆襄铁壁大将】，打通西进五丈原之路！',
    goalType: 'clear_region_boss',
    targetStageId: 'jx_stage3_boss',
    targetCount: 1,
    rewardGold: 1850,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 6 },
      { itemId: 'wu_xue_can_ye', quantity: 6 },
    ],
    rewardTitle: '荆襄龙胆',
  },

  // === 第八章 · 五丈原支线 ===
  {
    id: 'quest_wz_altar',
    regionId: 'wuzhang',
    title: '七星秘坛 · 稳固星阵',
    giver: '星象方士',
    description: '累计平息「七星续命坛」异象 2 次，收集散落五丈原的星辰残页。',
    goalType: 'clear_stage_count',
    targetStageId: 'wz_stage2',
    targetCount: 2,
    rewardGold: 1800,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 6 },
      { itemId: 'helmet_jiutian_diadem', quantity: 1 },
    ],
  },
  {
    id: 'quest_wz_boss',
    regionId: 'wuzhang',
    title: '五丈斩魔 · 开启南天桥',
    giver: '江湖百晓生',
    description: '击败第八章守关强敌【星陨妖将·裂隙魔尊】，正式开启通往第九章九天玄女宫之门！',
    goalType: 'clear_region_boss',
    targetStageId: 'wz_stage3_boss',
    targetCount: 1,
    rewardGold: 2400,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 8 },
      { itemId: 'boots_lingbo_celestial', quantity: 1 },
    ],
    rewardTitle: '五丈破星',
  },

  // === 第九章（终章）· 九天玄女宫支线 ===
  {
    id: 'quest_jt_bridge',
    regionId: 'jiutian',
    title: '星桥问心 · 历练无双',
    giver: '玄女司星官',
    description: '累计通过「南天星桥」2 次，以四阵营精锐之阵印证平生所学！',
    goalType: 'clear_stage_count',
    targetStageId: 'jt_stage1',
    targetCount: 2,
    rewardGold: 2600,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 8 },
      { itemId: 'wu_xue_can_ye', quantity: 8 },
    ],
  },
  {
    id: 'quest_jt_ending',
    regionId: 'jiutian',
    title: '终章圆梦 · 面见九天玄女',
    giver: '九天玄女',
    description: '通关第九章最终试炼「九天星海 · 玄女终试」，圆满《故梦三国 · 侠客行》九章史诗！',
    goalType: 'clear_region_boss',
    targetStageId: 'jt_stage3_boss',
    targetCount: 1,
    rewardGold: 8888,
    rewardItems: [
      { itemId: 'xi_sui_dan', quantity: 15 },
      { itemId: 'wu_xue_can_ye', quantity: 12 },
    ],
    rewardTitle: '九天侠圣',
  },
];

export function getSideQuestsByRegion(regionId: RegionId): SideQuestDef[] {
  return SIDE_QUESTS.filter((q) => q.regionId === regionId);
}
