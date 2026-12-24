import type { RegionId, StageDef } from '../types/index.js';

export const ALL_STAGES: StageDef[] = [
  // ==================== 城池一：黑风山麓（Lv.1~4） ====================
  {
    id: 'ch1_stage1',
    regionId: 'heifeng',
    chapter: 1,
    order: 1,
    name: '官道破贼',
    subtitle: '双盗贼首秀 · 牛刀小试',
    recommendedLevel: 1,
    isRepeatable: true,
    description: '官道旁两名凶悍的山林草寇正截路劫掠，孤身一人若只顾平砍硬拼极易吃亏！',
    tacticalHint: '善用【绝技】与背包里的【金疮药】即可单挑破贼；若一时落败也别气馁，乱世街头自有奇遇相逢。',
    enemies: [
      { templateId: 'mountain_thug', level: 1 },
      { templateId: 'mountain_thug', level: 1 },
    ],
    rewardGold: 85,
    rewardExp: 75,
    dropItems: [
      { itemId: 'jin_chuang_yao', quantity: 1, chance: 0.8 },
      { itemId: 'chu_ji_zhao_xiang_fu', quantity: 1, chance: 0.7 },
      { itemId: 'wu_xue_can_ye', quantity: 1, chance: 0.5 },
      { itemId: 'bracer_copper_guard', quantity: 1, chance: 0.45 },
    ],
  },
  {
    id: 'ch1_stage2',
    regionId: 'heifeng',
    chapter: 1,
    order: 2,
    name: '黄巾斥候营',
    subtitle: '战阵招降 · 初识医道',
    recommendedLevel: 2,
    isRepeatable: true,
    description: '黄巾妖术师胁迫了一名青囊药童在此扎营。破敌之余，不妨将药童招降入队！',
    tacticalHint: '压低【青囊药童】血量并用【初级招降符】收服，有了奶妈后【舍命一击】流派即可起飞。',
    enemies: [
      { templateId: 'yellow_turban_scout', level: 2 },
      { templateId: 'qingnang_acolyte', level: 2 },
      { templateId: 'mountain_thug', level: 2 },
    ],
    rewardGold: 130,
    rewardExp: 115,
    dropItems: [
      { itemId: 'chu_ji_zhao_xiang_fu', quantity: 1, chance: 0.9 },
      { itemId: 'xi_sui_dan', quantity: 1, chance: 0.55 },
      { itemId: 'helmet_cloth_cap', quantity: 1, chance: 0.45 },
    ],
  },
  {
    id: 'ch1_stage3',
    regionId: 'heifeng',
    chapter: 1,
    order: 3,
    name: '四方英杰岭',
    subtitle: '魏蜀吴群雄 · 招降名将',
    recommendedLevel: 3,
    isRepeatable: true,
    description: '四方英杰在此切磋避乱。若能以礼服人并成功招降，便可集齐魏（沉默）、蜀（舍命）、吴（火烧）、群雄（画地成牢）四大绝学！',
    tacticalHint: '本关可反复挑战！优先招降带【封言沉默】的荀攸、【画地成牢】的诡道奇士或【舍命一击】的关平。',
    enemies: [
      { templateId: 'wei_xunyou', level: 3 },
      { templateId: 'shu_guanping', level: 3 },
      { templateId: 'wu_lubo', level: 3 },
      { templateId: 'qun_jushu', level: 3 },
    ],
    rewardGold: 190,
    rewardExp: 165,
    dropItems: [
      { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 1, chance: 0.65 },
      { itemId: 'xi_sui_dan', quantity: 1, chance: 0.75 },
      { itemId: 'boots_wind_leather', quantity: 1, chance: 0.4 },
    ],
  },
  {
    id: 'ch1_stage4_boss',
    regionId: 'heifeng',
    chapter: 1,
    order: 4,
    name: '黑风聚义厅',
    subtitle: '黑风山守关 BOSS · 解锁小沛',
    recommendedLevel: 4,
    isBossStage: true,
    isRepeatable: true,
    description: '黑风大当家手握神秘“玄女玉符”坐镇聚义厅，每隔两回合便会蓄力毁天灭地的全体大招！',
    tacticalHint:
      '【破关秘诀】看到 BOSS 蓄力红光预警时，立刻用「眩晕 / 画地成牢 / 沉默(仅法术)」打断并触发破防，再以「舍命一击 + 治疗」稳步击破！',
    enemies: [
      { templateId: 'heifeng_guard', level: 3 },
      { templateId: 'boss_heifeng_lord', level: 4 },
      { templateId: 'yellow_turban_scout', level: 3 },
    ],
    rewardGold: 360,
    rewardExp: 320,
    dropItems: [
      { itemId: 'book_hua_di', quantity: 1, chance: 1.0 },
      { itemId: 'xi_sui_dan', quantity: 2, chance: 1.0 },
      { itemId: 'wu_xue_can_ye', quantity: 2, chance: 1.0 },
      { itemId: 'helmet_crimson_helm', quantity: 1, chance: 0.65 },
    ],
    postStoryId: 'chapter1_epilogue',
  },

  // ==================== 城池二：小沛城（Lv.5~7） ====================
  {
    id: 'xp_stage1',
    regionId: 'xiaopei',
    chapter: 2,
    order: 1,
    name: '小沛城郊',
    subtitle: '徐州除害 · 收集蓝装',
    recommendedLevel: 5,
    isRepeatable: true,
    description: '刚抵小沛城外，便见流窜的淮南斥候与黑风余党滋扰百姓，先替小沛百姓扫清城郊！',
    tacticalHint: '敌方带有火攻与破甲，建议先在驿馆给全员配齐【五槽装备】尤其是加防御的衣服与护腕。',
    enemies: [
      { templateId: 'heifeng_guard', level: 5 },
      { templateId: 'yellow_turban_scout', level: 5 },
      { templateId: 'mountain_thug', level: 5 },
    ],
    rewardGold: 260,
    rewardExp: 240,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 1, chance: 0.85 },
      { itemId: 'wu_xue_can_ye', quantity: 2, chance: 0.75 },
      { itemId: 'bracer_pojun_gold', quantity: 1, chance: 0.38 },
      { itemId: 'da_huan_dan', quantity: 1, chance: 0.7 },
    ],
  },
  {
    id: 'xp_stage2',
    regionId: 'xiaopei',
    chapter: 2,
    order: 2,
    name: '陷阵营前哨',
    subtitle: '可招降名将 · 高顺陷阵营',
    recommendedLevel: 6,
    isRepeatable: true,
    description: '天下闻名的【高顺·陷阵营】奉命驻守小沛隘口，纪律严明！若能招降高顺，队伍前排将坚如磐石。',
    tacticalHint: '【高顺·陷阵营】可招降！他自带【陷阵冲锋(眩晕断大)】与【铁壁护心(全队盾+鼓舞)】，备好玄光招降符将其残血收服！',
    enemies: [
      { templateId: 'unit_gaoshun', level: 6 },
      { templateId: 'heifeng_guard', level: 6 },
      { templateId: 'qingnang_acolyte', level: 6 },
    ],
    rewardGold: 330,
    rewardExp: 300,
    dropItems: [
      { itemId: 'boots_cloud_rider', quantity: 1, chance: 0.45 },
      { itemId: 'weapon_silver_spear', quantity: 1, chance: 0.35 },
      { itemId: 'xi_sui_dan', quantity: 2, chance: 0.75 },
    ],
  },
  {
    id: 'xp_stage3_boss',
    regionId: 'xiaopei',
    chapter: 2,
    order: 3,
    name: '辕门射戟台',
    subtitle: '小沛守关 BOSS · 解锁虎牢关',
    recommendedLevel: 7,
    isBossStage: true,
    isRepeatable: true,
    description: '淮南猛将【纪灵】提五十斤三尖两刃刀兵临小沛城下！破此大敌方可挥师北上虎牢关。',
    tacticalHint:
      '纪灵的【三尖破军斩】为物理蓄力大招，【封言沉默】无法打断！必须备好「眩晕」或「画地成牢」，并给控场角色穿上战靴抢先手！',
    enemies: [
      { templateId: 'unit_gaoshun', level: 6 },
      { templateId: 'boss_jiling', level: 7 },
      { templateId: 'wu_lubo', level: 6 },
    ],
    rewardGold: 520,
    rewardExp: 460,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 3, chance: 1.0 },
      { itemId: 'armor_jiangdong_robe', quantity: 1, chance: 0.75 },
      { itemId: 'helmet_purple_crown', quantity: 1, chance: 0.65 },
    ],
    postStoryId: 'xiaopei_epilogue',
  },

  // ==================== 城池三：虎牢关（Lv.8~10） ====================
  {
    id: 'hl_stage1',
    regionId: 'hulao',
    chapter: 3,
    order: 1,
    name: '汜水关前哨',
    subtitle: '群雄讨董 · 西凉铁骑',
    recommendedLevel: 8,
    isRepeatable: true,
    description: '踏入司隶咽喉汜水关，迎面遇上重甲林立的西凉精锐与火计策士。',
    tacticalHint: '建议将主力随从（含师父赠予的盗贼！）用洗髓丹升至【名将】或【无双】品质，全属性飙升后推图极爽！',
    enemies: [
      { templateId: 'heifeng_guard', level: 8 },
      { templateId: 'heifeng_guard', level: 8 },
      { templateId: 'wu_lubo', level: 8 },
      { templateId: 'wei_xunyou', level: 8 },
    ],
    rewardGold: 420,
    rewardExp: 390,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 2, chance: 0.85 },
      { itemId: 'bracer_warlord', quantity: 1, chance: 0.32 },
    ],
  },
  {
    id: 'hl_stage2',
    regionId: 'hulao',
    chapter: 3,
    order: 2,
    name: '温酒斩将台',
    subtitle: '四阵营精锐混战 · 掉紫装',
    recommendedLevel: 9,
    isRepeatable: true,
    description: '虎牢关前各方豪杰狭路相逢，高顺陷阵营与诡道奇士联手把守关前校场！',
    tacticalHint: '优先用【火烧燎原】压低敌方全员血线，注意对面也有控制技，可开护盾稳住节奏。',
    enemies: [
      { templateId: 'unit_gaoshun', level: 9 },
      { templateId: 'shu_guanping', level: 9 },
      { templateId: 'qun_jushu', level: 9 },
      { templateId: 'qingnang_acolyte', level: 9 },
    ],
    rewardGold: 520,
    rewardExp: 470,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 2, chance: 0.9 },
      { itemId: 'boots_chitu_war', quantity: 1, chance: 0.38 },
      { itemId: 'armor_hulao_heavy', quantity: 1, chance: 0.35 },
    ],
  },
  {
    id: 'hl_stage3_boss',
    regionId: 'hulao',
    chapter: 3,
    order: 3,
    name: '虎牢雄关 · 战神试炼',
    subtitle: '虎牢关终极 BOSS · 解锁许昌',
    recommendedLevel: 10,
    isBossStage: true,
    isRepeatable: true,
    description: '人中吕布，马中赤兔！凝聚乱世战意的【虎牢战神·吕布残影】横戟立于关楼之上！',
    tacticalHint:
      '吕布速度极快且会交替蓄力物理【无双画戟破】与法术【赤兔焚天势】！务必配备高阶战靴抢先手，双硬控轮转打断 + 舍命一击破甲速杀！',
    enemies: [
      { templateId: 'unit_gaoshun', level: 9 },
      { templateId: 'boss_lvbu_shadow', level: 10 },
      { templateId: 'qun_jushu', level: 9 },
    ],
    rewardGold: 820,
    rewardExp: 720,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 4, chance: 1.0 },
      { itemId: 'weapon_fangtian_halberd', quantity: 1, chance: 0.75 },
      { itemId: 'helmet_wolong_crown', quantity: 1, chance: 0.6 },
    ],
    postStoryId: 'hulao_epilogue',
  },

  // ==================== 城池四：许昌城（Lv.11~13） ====================
  {
    id: 'xc_stage1',
    regionId: 'xuchang',
    chapter: 4,
    order: 1,
    name: '许都演武场',
    subtitle: '魏武精锐 · 官渡前奏',
    recommendedLevel: 11,
    isRepeatable: true,
    description: '奉天子以令不臣的许昌都城戒备森严，先在演武场会一会曹魏谋士与虎将！',
    tacticalHint: '敌方荀攸会释放【封言沉默】，记得带治疗/物理双修角色避免被单点封技。',
    enemies: [
      { templateId: 'wei_xunyou', level: 11 },
      { templateId: 'wei_xunyou', level: 11 },
      { templateId: 'shu_guanping', level: 11 },
      { templateId: 'heifeng_guard', level: 11 },
    ],
    rewardGold: 660,
    rewardExp: 600,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 3, chance: 0.9 },
      { itemId: 'helmet_wolong_crown', quantity: 1, chance: 0.4 },
    ],
  },
  {
    id: 'xc_stage2',
    regionId: 'xuchang',
    chapter: 4,
    order: 2,
    name: '官渡粮道暗战',
    subtitle: '火计袭营 · 紫金珍宝',
    recommendedLevel: 12,
    isRepeatable: true,
    description: '夜袭粮道之际遭遇四方高手伏击，破此阵即可直入许昌天命密阁！',
    tacticalHint: '敌方续航与火烧伤害兼具，优先集火秒杀药童或直接用【火烧燎原】对轰压血。',
    enemies: [
      { templateId: 'wu_lubo', level: 12 },
      { templateId: 'qun_jushu', level: 12 },
      { templateId: 'unit_gaoshun', level: 12 },
      { templateId: 'qingnang_acolyte', level: 12 },
    ],
    rewardGold: 780,
    rewardExp: 720,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 3, chance: 0.95 },
      { itemId: 'weapon_qinggang_sword', quantity: 1, chance: 0.28 },
    ],
  },
  {
    id: 'xc_stage3_boss',
    regionId: 'xuchang',
    chapter: 4,
    order: 3,
    name: '许昌 · 密阁试炼',
    subtitle: '第四章终极 BOSS · 权谋较量',
    recommendedLevel: 13,
    isBossStage: true,
    isRepeatable: true,
    description: '密阁深处棋局重重，深沉莫测的【司马暗卫·许都监军】布下七星奇门阵，静候能破局的乱世奇才！',
    tacticalHint:
      '许都监军的【七星奇门阵】附带全体灼烧与沉默！建议全队觉醒无双被动天赋，备齐沉默、眩晕、画地成牢与群疗！',
    enemies: [
      { templateId: 'wei_xunyou', level: 12 },
      { templateId: 'boss_xuchang_envoy', level: 13 },
      { templateId: 'wu_lubo', level: 12 },
    ],
    rewardGold: 1280,
    rewardExp: 1100,
    dropItems: [
      { itemId: 'xi_sui_dan', quantity: 4, chance: 1.0 },
      { itemId: 'armor_xuannv_robe', quantity: 1, chance: 0.8 },
      { itemId: 'weapon_qinggang_sword', quantity: 1, chance: 0.65 },
    ],
    postStoryId: 'xuchang_epilogue',
  },
];

/** 保持兼容导出：第一章（黑风山）关卡列表 */
export const CHAPTER_ONE_STAGES: StageDef[] = ALL_STAGES.filter((s) => s.regionId === 'heifeng');

/** 九章长线史诗远景（第 5～9 章，将「九天玄女」稳稳沉淀至第九章终章！） */
export const UPCOMING_CHAPTERS = [
  {
    chapter: 5,
    title: '第五章 · 官渡鏖战',
    summary: '袁曹决战中原，夜袭乌巢烧粮草，迎战河北四庭柱。',
    status: '筹备中',
  },
  {
    chapter: 6,
    title: '第六章 · 赤壁烽烟',
    summary: '百万连环战船借东风火攻，江东群英与魏武水师巅峰对决。',
    status: '筹备中',
  },
  {
    chapter: 7,
    title: '第七章 · 荆襄争雄',
    summary: '蜀汉五虎与魏吴名将逐鹿荆襄汉中，乱世群雄全员集结。',
    status: '筹备中',
  },
  {
    chapter: 8,
    title: '第八章 · 五丈星落',
    summary: '秋风五丈原，古匣异象骤启，乱世背后的上古裂隙初现端倪。',
    status: '筹备中',
  },
  {
    chapter: 9,
    title: '第九章（终章）· 九天玄女',
    summary: '历经八章三国血火终抵九天星海，直面九天玄女终极天命试炼。',
    status: '终章规划',
  },
];

export function getStagesByRegion(regionId: RegionId): StageDef[] {
  return ALL_STAGES.filter((s) => s.regionId === regionId).sort((a, b) => a.order - b.order);
}

export function getStageDef(stageId: string): StageDef {
  const stage = ALL_STAGES.find((s) => s.id === stageId);
  if (!stage) {
    throw new Error(`未知关卡 ID: ${stageId}`);
  }
  return stage;
}
