import type { StorySceneDef } from '../types/index.js';

export const STORY_SCENES: Record<string, StorySceneDef> = {
  // === 序章：孤身入乱世（不再强送盗贼，让新手村隐藏奇遇真正珍贵动人） ===
  prologue_mentor: {
    id: 'prologue_mentor',
    title: '乱世初启 · 孤身仗剑',
    chapterLabel: '序章',
    backdropImage: '/assets/cg/cg_prologue_dawn.webp',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '东汉末年，黄巾四起，官道贼寇横行。你辞别故里，孤身一人仗剑踏入这片烽烟初起的乱世江湖。',
      },
      {
        speaker: '驿馆掌柜',
        speakerTitle: '江湖百晓生线人',
        avatarKey: 'unit_wei_xunyou',
        side: 'right',
        text: '小少侠，城郊官道近来聚了一伙山林草寇，寻常人单枪匹马可不好对付。行囊里备好金疮药、多运用绝技与招降，切莫一味死拼！',
      },
      {
        speaker: '你',
        speakerTitle: '初入乱世',
        side: 'left',
        text: '多谢掌柜提点。乱世之中，总要走出自己的第一步——',
      },
    ],
    choice: {
      choiceKey: 'prologue_vow',
      prompt: '面对眼前风雨飘摇的乱世，你在心中立下怎样的初志？',
      options: [
        {
          id: 'benevolence',
          label: '济世安民，护一方平安',
          subtitle: '仁义 +2 · 掌柜赠金疮药×2',
          epilogueText: '掌柜闻言欣慰点头，悄悄往你行囊里多塞了两瓶金疮药：“侠义心肠，愿你一路平安！”',
          reputationDelta: { benevolence: 2 },
          rewardItems: [{ itemId: 'jin_chuang_yao', quantity: 2 }],
        },
        {
          id: 'prestige',
          label: '乱世扬名，建不世功业',
          subtitle: '威望 +2 · 获行军盘缠 60 铜钱',
          epilogueText: '掌柜哈哈大笑，递上一袋碎钱：“好志气！这几十文钱算老朽提前结交未来的大将军！”',
          reputationDelta: { prestige: 2 },
          rewardGold: 60,
        },
      ],
    },
  },

  // === 新手村永久隐藏奇遇：致敬当年那位送双盗贼后消失在人海的陌生人 ===
  hidden_stranger_gift: {
    id: 'hidden_stranger_gift',
    title: '陌路奇遇 · 无名侠客',
    chapterLabel: '隐藏奇遇',
    backdropImage: '/assets/cg/cg_stranger_gift.webp',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '你在城郊讨伐山贼时接连落败。暮色四合，衣衫沾尘，连手中的兵器都有些握不稳了。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '一位路过的无名侠客停下了脚步。',
      },
      {
        speaker: '无名侠客',
        speakerTitle: '陌路过客',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '「小兄弟，我看你独自闯荡，实在有些吃力。」',
      },
      {
        speaker: '无名侠客',
        speakerTitle: '陌路过客',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '「我这儿有两个不成器的手下，以后就跟着你吧。」',
      },
      {
        speaker: '绿林飞贼·疾风',
        speakerTitle: '盗贼随从入麾',
        avatarKey: 'unit_bandit_alpha',
        side: 'left',
        text: '俺和影刃今后便追随少侠左右！咱们这就杀回官道，替少侠把那些山贼一举扫平！',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '获得随从：绿林飞贼·疾风、绿林巧贼·影刃（盗贼 × 2，已为你重整血气编入战队）。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '无名侠客转身离去，消失在人群中。此后，你再也没有见过他。',
      },
    ],
  },

  scam_exposed_easter_egg: {
    id: 'scam_exposed_easter_egg',
    title: '明察秋毫 · 揭穿黑心摊主',
    chapterLabel: '江湖奇遇',
    lines: [
      {
        speaker: '你',
        speakerTitle: '一眼识破',
        side: 'left',
        text: '且慢！你这摊位招牌写着【精炼金疮药×100 特惠急出】，怎么货架上实际只有 10 颗，少了一个数量级？！',
      },
      {
        speaker: '黑心摊主·钱多宝',
        speakerTitle: '慌乱辩解',
        avatarKey: 'unit_thug',
        side: 'right',
        text: '哎呀……这、这笔墨晕开了，手滑多写了个零！少侠小点声，别坏我生意……',
      },
      {
        speaker: '路过的青衫少年',
        speakerTitle: '差一点中招',
        avatarKey: 'hero_strategist',
        side: 'left',
        text: '天哪！我刚攒了整整 50 贯辛苦钱，差点看标题就直接买下来了！若是被骗，真不知该如何面对家中父母……多谢少侠提醒！',
      },
      {
        speaker: '集市巡检',
        speakerTitle: '公正裁决',
        avatarKey: 'unit_wei_xunyou',
        side: 'right',
        text: '好个惯犯钱多宝，竟专挑热血少年下手！即刻查封黑心摊位！少侠明察秋毫，请收下赏银与灵符，今后本集市每笔交易皆强制核对单价与数量！',
      },
    ],
  },

  chapter1_epilogue: {
    id: 'chapter1_epilogue',
    title: '黑风破寨 · 古匣初现',
    chapterLabel: '第一章终',
    backdropImage: '/assets/cg/cg_heifeng_siege.webp',
    lines: [
      {
        speaker: '黑风大当家·张闿',
        speakerTitle: '败阵伏诛',
        avatarKey: 'boss_heifeng_lord',
        side: 'right',
        text: '可恶……我蓄力半天的绝招竟被你们接连打断！还有那招以命换命的打法，简直疯子……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '黑风寨火光渐息，石坛上静静放着一只刻满古老云雷纹的青铜残匣，似与寻常黄巾之物截然不同。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第一章·黑风山麓 完】前方【小沛城】已为你开放！寨中尚余不少被胁迫的乡勇与散落军资，你打算如何处置？',
      },
    ],
    choice: {
      choiceKey: 'ch1_heifeng_aftermath',
      prompt: '破寨之后，面对寨中降卒与战利品，你的抉择是？',
      options: [
        {
          id: 'mercy',
          label: '宽宥降卒，散财济民',
          subtitle: '仁义 +2 · 乡民敬献【洗髓丹×1】',
          epilogueText: '受助乡民感激涕零，一位老道士将珍藏的一枚【洗髓丹】郑重赠予了你。',
          reputationDelta: { benevolence: 2 },
          rewardItems: [{ itemId: 'xi_sui_dan', quantity: 1 }],
        },
        {
          id: 'spoils',
          label: '清点秘库，充实军备',
          subtitle: '威望 +2 · 获 180 铜钱 + 武学残页×2',
          epilogueText: '你整顿了山寨军库，寻得一批实用军饷与古旧【武学残页】，队伍实力大增。',
          reputationDelta: { prestige: 2 },
          rewardGold: 180,
          rewardItems: [{ itemId: 'wu_xue_can_ye', quantity: 2 }],
        },
      ],
    },
  },

  xiaopei_epilogue: {
    id: 'xiaopei_epilogue',
    title: '辕门定局 · 挥师虎牢',
    chapterLabel: '第二章终',
    lines: [
      {
        speaker: '纪灵·三尖猛将',
        speakerTitle: '败阵收兵',
        avatarKey: 'boss_jiling',
        side: 'right',
        text: '好个懂得抢先手断我刀势的奇才！小沛既不可夺，某且退兵……但前方虎牢关上的那位战神残影，可远比我棘手百倍！',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第二章·小沛风云 完】徐州危机暂解，天下雄关【虎牢关】已在北方地平线浮现！',
      },
    ],
  },

  hulao_epilogue: {
    id: 'hulao_epilogue',
    title: '虎牢扬威 · 剑指许昌',
    chapterLabel: '第三章终',
    backdropImage: '/assets/cg/cg_hulao_wargod.webp',
    lines: [
      {
        speaker: '虎牢战神·吕布残影',
        speakerTitle: '战意消散',
        avatarKey: 'boss_lvbu_shadow',
        side: 'right',
        text: '痛快！能接连破我无双画戟、又敢以命换命与我硬拼者，天下寥寥！往【许昌城】去吧，中原棋局才刚刚开始……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第三章·虎牢雄关 完】雄关烽烟渐散，曹魏都城【许昌城】正式解锁！',
      },
    ],
    choice: {
      choiceKey: 'ch3_hulao_reflection',
      prompt: '战神残影散去之际，你凝望城楼上遗留的戟痕，心中领悟了什么？',
      options: [
        {
          id: 'might',
          label: '敬重绝世武勇，磨砺筋骨',
          subtitle: '威望 +2 · 获稀缺【洗髓丹×2】',
          epilogueText: '你在战神戟意中悟得炼体门径，并拾获两枚战阵遗落的稀缺【洗髓丹】！',
          reputationDelta: { prestige: 2 },
          rewardItems: [{ itemId: 'xi_sui_dan', quantity: 2 }],
        },
        {
          id: 'strategy',
          label: '细推阵法破绽，研习武艺',
          subtitle: '智谋 +2 · 获【武学残页×4】',
          epilogueText: '你冷静拆解了虎牢攻防之妙，在城楼兵书架间拓印下四张珍贵【武学残页】！',
          reputationDelta: { wisdom: 2 },
          rewardItems: [{ itemId: 'wu_xue_can_ye', quantity: 4 }],
        },
      ],
    },
  },

  xuchang_epilogue: {
    id: 'xuchang_epilogue',
    title: '许昌密阁 · 风云再起',
    chapterLabel: '第四章终',
    lines: [
      {
        speaker: '司马暗卫·许都监军',
        speakerTitle: '收阵颔首',
        avatarKey: 'boss_xuchang_envoy',
        side: 'right',
        text: '好精妙的四阵营控场与续航配合……难怪能一路闯过小沛与虎牢关。这卷官渡布防密报便归你了。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '密阁深处的青铜古匣忽然轻鸣了一声，却依旧紧闭未启——乱世才走过不到一半，官渡、赤壁、荆襄、五丈原仍在前方静候……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第四章·许昌暗流 完】官渡大战一触即发，【第五章 · 官渡古营】已在大地图上为你正式解锁！',
      },
    ],
  },

  guandu_epilogue: {
    id: 'guandu_epilogue',
    title: '官渡定鼎 · 南望长江',
    chapterLabel: '第五章终',
    lines: [
      {
        speaker: '颜良·河北上将',
        speakerTitle: '收刀叹服',
        avatarKey: 'boss_yanliang',
        side: 'right',
        text: '好个沉着破招的狠角色！某纵横河北半生，今日竟败在你手……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第五章·官渡鏖战 完】乌巢余烟未散，南国大江战鼓已响——【第六章 · 赤壁古渡】已解锁！',
      },
    ],
  },

  chibi_epilogue: {
    id: 'chibi_epilogue',
    title: '东风破浪 · 剑指荆襄',
    chapterLabel: '第六章终',
    lines: [
      {
        speaker: '曹魏水师都督',
        speakerTitle: '乘舟撤退',
        avatarKey: 'boss_caowei_admiral',
        side: 'right',
        text: '东南风一起，铁索连舟反成火海……阁下智勇双全，且看荆襄樊城能否挡你锋芒！',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第六章·赤壁烽烟 完】赤壁火光照彻大江，【第七章 · 荆襄古郡】已在大地图上开放！常山赵子龙与卧龙奇谋皆待你结交！',
      },
    ],
  },

  jingxiang_epilogue: {
    id: 'jingxiang_epilogue',
    title: '荆襄风云 · 古匣骤鸣',
    chapterLabel: '第七章终',
    lines: [
      {
        speaker: '荆襄铁壁大将',
        speakerTitle: '卸甲拱手',
        avatarKey: 'boss_jingxiang_general',
        side: 'right',
        text: '连我八门金锁阵都被你用破招与舍命奇策拆解……天命所归，非人力可阻。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '樊城归定之夜，你自许昌带出的那只青铜古匣忽然发出清越剑鸣，匣面星纹遥指西方秋风肃杀之处——【第八章 · 五丈原】已解锁！',
      },
    ],
  },

  wuzhang_epilogue: {
    id: 'wuzhang_epilogue',
    title: '五丈星落 · 南天桥启',
    chapterLabel: '第八章终',
    lines: [
      {
        speaker: '星陨妖将·裂隙魔尊',
        speakerTitle: '化作星尘',
        avatarKey: 'boss_wuzhang_demon',
        side: 'right',
        text: '竟能以凡世群雄之力斩破星陨……原来这乱世气运，真在你等侠客掌中……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '妖障散去，青铜古匣彻底化作万千星芒冲上云霄，东南云海间浮现出一座横跨星河的翡翠玉桥——',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【第八章·五丈星落 完】最终章【第九章 · 九天玄女宫】已正式开启！去迎接属于这场故梦的最终试炼吧！',
      },
    ],
  },

  jiutian_ending: {
    id: 'jiutian_ending',
    title: '九天玄女 · 故梦重逢',
    chapterLabel: '第九章终章',
    backdropImage: '/assets/cg/cg_jiutian_xuannv.webp',
    lines: [
      {
        speaker: '九天玄女',
        speakerTitle: '九天仙尊',
        avatarKey: 'boss_jiutian_xuannv',
        side: 'right',
        text: '历经黑风、小沛、虎牢、许昌、官渡、赤壁、荆襄与五丈原……你不仅以智破招，更一路守护着同行伙伴。',
      },
      {
        speaker: '九天玄女',
        speakerTitle: '九天仙尊',
        avatarKey: 'boss_jiutian_xuannv',
        side: 'right',
        text: '三国乱世原是一场考验人心的棋局——有人在集市迷失贪念，也有陌生侠客在夕阳古道上不求回报地赠你一对得力帮手。',
      },
      {
        speaker: '你',
        speakerTitle: '九天侠圣',
        side: 'left',
        text: '一路走来，无论昔日官道上的两只绿林盗贼，还是魏蜀吴群雄各位英杰，都是这场梦里最珍贵的风景。',
      },
      {
        speaker: '九天玄女',
        speakerTitle: '九天仙尊',
        avatarKey: 'boss_jiutian_xuannv',
        side: 'right',
        text: '试炼已毕，星河为证。如今青铜天命已定，少侠愿作何选择？',
      },
    ],
    choice: {
      choiceKey: 'ch9_final_ending',
      prompt: '立于九天云海之上俯瞰九州山河，你的终章抉择是？',
      options: [
        {
          id: 'mortal_journey',
          label: '归返人间，再走侠客行',
          subtitle: '仁义 +5 · 铭刻【九天侠圣】· 获洗髓丹×10',
          epilogueText:
            '你向九天玄女微微拱手，转身走下翡翠星桥回到烟火人间。夕阳古道依旧温暖，只要你想起那段青春，这场江湖便永不散场。【全九章 · 完】',
          reputationDelta: { benevolence: 5 },
          rewardItems: [{ itemId: 'xi_sui_dan', quantity: 10 }],
          rewardTitle: '九天侠圣',
        },
        {
          id: 'star_guardian',
          label: '执掌星符，护佑九州安宁',
          subtitle: '威望 +3 · 智谋 +3 · 铭刻【天命星君】· 获武学残页×10',
          epilogueText:
            '星河玉符化作一缕暖光落入你掌心，从此九州再无无端战火与市井欺诈，群雄威名与少年壮志永载星海。【全九章 · 完】',
          reputationDelta: { prestige: 3, wisdom: 3 },
          rewardItems: [{ itemId: 'wu_xue_can_ye', quantity: 10 }],
          rewardTitle: '天命星君',
        },
      ],
    },
  },

  // ==================== 全部九章 BOSS 战前对峙 & 经典中段抉择奇遇 ====================
  ch1_boss_pre: {
    id: 'ch1_boss_pre',
    title: '黑风聚义厅 · 寨主拦路',
    chapterLabel: '第一章 · 战前对峙',
    backdropImage: '/assets/cg/cg_heifeng_boss.webp',
    lines: [
      {
        speaker: '黑风大当家·张闿',
        speakerTitle: '黑风寨主',
        avatarKey: 'boss_heifeng_lord',
        side: 'right',
        text: '哪里来的毛头小儿，竟敢一路杀上老子的黑风聚义厅！今夜便叫你尝尝我这双绝杀招的厉害！',
      },
      {
        speaker: '你',
        speakerTitle: '迎锋而立',
        side: 'left',
        text: '劫掠乡里、鱼肉官道，今日便是你黑风寨覆灭之时！诸位稳住阵脚——他蓄力亮红光时，立刻用眩晕、沉默或画地成牢破他大招！',
      },
    ],
  },

  ch2_boss_pre: {
    id: 'ch2_boss_pre',
    title: '小沛城外 · 纪灵压阵',
    chapterLabel: '第二章 · 战前对峙',
    backdropImage: '/assets/cg/cg_xiaopei_battle.webp',
    lines: [
      {
        speaker: '纪灵·三尖猛将',
        speakerTitle: '淮南先锋',
        avatarKey: 'boss_jiling',
        side: 'right',
        text: '我奉仲家天子之命统兵十万南下，区区小沛游侠也敢螳臂当车？看我三尖两刃刀把你们碾作齑粉！',
      },
      {
        speaker: '你',
        speakerTitle: '守城迎敌',
        side: 'left',
        text: '城内百姓尚未撤尽，半步不退！盯紧纪灵的【三尖破军斩】，抓准破绽一举破阵！',
      },
    ],
  },

  ch3_boss_pre: {
    id: 'ch3_boss_pre',
    title: '虎牢雄关 · 战神残影',
    chapterLabel: '第三章 · 战前对峙',
    backdropImage: '/assets/cg/cg_hulao_lvbu.webp',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '残阳如血，虎牢关前战旗猎猎。一道身披红锦兽面吞头连环铠的绝世身影手持方天画戟，横立关隘正中。',
      },
      {
        speaker: '虎牢战神·吕布残影',
        speakerTitle: '人中吕布',
        avatarKey: 'boss_lvbu_shadow',
        side: 'right',
        text: '天下十八路诸侯皆畏我如虎，尔等竟敢主动叩关？好！若能在我画戟之下撑过十合，便准你过关！',
      },
      {
        speaker: '你',
        speakerTitle: '战意沸腾',
        side: 'left',
        text: '昔日三英战吕布传为千古佳话，今日便由我等再破这无双画戟！',
      },
    ],
  },

  ch4_boss_pre: {
    id: 'ch4_boss_pre',
    title: '许昌密阁 · 七星棋局',
    chapterLabel: '第四章 · 战前对峙',
    lines: [
      {
        speaker: '司马暗卫·许都监军',
        speakerTitle: '秘阁执棋人',
        avatarKey: 'boss_xuchang_envoy',
        side: 'right',
        text: '少侠好身手，竟能穿透许都重重暗哨直入密阁。可惜这只刻满云雷纹的上古青铜古匣，关乎九州天命，岂容外人染指？',
      },
      {
        speaker: '你',
        speakerTitle: '步步紧逼',
        side: 'left',
        text: '官渡军情与古匣之秘俱在此间——想要拦我，先过我手中兵器与麾下兄弟这一关！',
      },
    ],
  },

  gd_wuchao_choice: {
    id: 'gd_wuchao_choice',
    title: '乌巢夜色 · 烧粮择策',
    chapterLabel: '第五章 · 战前抉择',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '夜风凛冽，乌巢粮营火把连绵数里。潜伏在山坡上的你望见营内守军戒备松懈，一旁堆满十万石军粮与灵丹辎重。',
      },
      {
        speaker: '你',
        speakerTitle: '夜袭统领',
        side: 'left',
        text: '趁今夜风高火急，我们是悄然绕后纵火断粮，还是直取中军夺其药箱补给？',
      },
    ],
    choice: {
      choiceKey: 'gd_wuchao_tactic',
      prompt: '面对乌巢大营，你决定如何打响今夜奇袭？',
      options: [
        {
          id: 'stealth_fire',
          label: '潜行纵火，先断敌军粮草',
          subtitle: '智谋 +2 · 获【玉露回春散】×2 + 武学残页×2',
          epilogueText: '火油倾泻而下，火光冲天而起！你在乱军中顺手截下军医药箱与前线秘卷，大军士气如虹！',
          reputationDelta: { wisdom: 2 },
          rewardItems: [
            { itemId: 'yu_lu_hui_chun', quantity: 2 },
            { itemId: 'wu_xue_can_ye', quantity: 2 },
          ],
        },
        {
          id: 'frontal_charge',
          label: '擂鼓强攻，直捣中军夺银',
          subtitle: '威望 +2 · 获军资 480 铜钱 + 洗髓丹×1',
          epilogueText: '一声号角撕裂夜空！众将士如猛虎下山直破营门，先缴军饷与灵丹入囊，随后挥师迎敌！',
          reputationDelta: { prestige: 2 },
          rewardGold: 480,
          rewardItems: [{ itemId: 'xi_sui_dan', quantity: 1 }],
        },
      ],
    },
  },

  ch5_boss_pre: {
    id: 'ch5_boss_pre',
    title: '白马渡口 · 颜良搦战',
    chapterLabel: '第五章 · 战前对峙',
    lines: [
      {
        speaker: '颜良·河北上将',
        speakerTitle: '河北四庭柱之首',
        avatarKey: 'boss_yanliang',
        side: 'right',
        text: '哼！乌巢失火又如何？只要我颜良一刀尚在，中原群雄便休想越过白马渡口半步！谁敢上前领死？',
      },
      {
        speaker: '你',
        speakerTitle: '迎刀出阵',
        side: 'left',
        text: '河北上将果然威猛，但你的破绽已被我等看穿！切记稳住前排防线，卡准蓄力时机打断绝命一刀！',
      },
    ],
  },

  cb_eastwind_choice: {
    id: 'cb_eastwind_choice',
    title: '七星江风 · 决战赤壁前夕',
    chapterLabel: '第六章 · 战前抉择',
    lines: [
      {
        speaker: '周瑜·美周郎',
        speakerTitle: '江东大都督',
        avatarKey: 'unit_zhouyu',
        side: 'right',
        text: '曹军楼船铁索相连，万事俱备，只欠今夜这阵东南劲风！少侠打算亲自率火船抢滩，还是随我登坛调度奇门？',
      },
    ],
    choice: {
      choiceKey: 'cb_eastwind_tactic',
      prompt: '赤壁烈焰一触即发，你的战前部署是？',
      options: [
        {
          id: 'fire_vanguard',
          label: '亲率赤壁火船抢滩破甲',
          subtitle: '威望 +2 · 获【九转金丹】×2 + 360 铜钱',
          epilogueText: '周瑜抚掌大笑，亲赠江东秘炼【九转金丹】与犒军赏银：“好胆魄！火起之时，全军随你杀穿连环船！”',
          reputationDelta: { prestige: 2 },
          rewardGold: 360,
          rewardItems: [{ itemId: 'jiu_zhuan_jin_dan', quantity: 2 }],
        },
        {
          id: 'wind_ritual',
          label: '助策奇门阵图，借风增势',
          subtitle: '智谋 +2 · 获【玉露回春散】×2 + 洗髓丹×1',
          epilogueText: '东南风呼啸大作，江面火势冲天！都督府奉上疗伤群药与洗髓丹，全军披风踏浪直指连环战船！',
          reputationDelta: { wisdom: 2 },
          rewardItems: [
            { itemId: 'yu_lu_hui_chun', quantity: 2 },
            { itemId: 'xi_sui_dan', quantity: 1 },
          ],
        },
      ],
    },
  },

  ch6_boss_pre: {
    id: 'ch6_boss_pre',
    title: '烈焰江心 · 决战水师主舰',
    chapterLabel: '第六章 · 战前对峙',
    lines: [
      {
        speaker: '曹魏水师都督',
        speakerTitle: '连环楼船统帅',
        avatarKey: 'boss_caowei_admiral',
        side: 'right',
        text: '纵使江东借得东南烈风又如何？我中军主舰尚存千弩奇门，敢踏上甲板者，统统葬身火海！',
      },
      {
        speaker: '你',
        speakerTitle: '踏火登舰',
        side: 'left',
        text: '连环船已化火龙，你大势已去！今日便在此一战定赤壁！',
      },
    ],
  },

  jx_wolong_choice: {
    id: 'jx_wolong_choice',
    title: '隆中竹海 · 卧龙问策',
    chapterLabel: '第七章 · 战前抉择',
    lines: [
      {
        speaker: '卧龙·奇谋先生',
        speakerTitle: '南阳隐士',
        avatarKey: 'unit_wolong',
        side: 'right',
        text: '少侠一路自黑风历练至此，倒有几分昔年乱世英杰气象。入我石兵八阵之前，且问一句：天下三分，何者为先？',
      },
    ],
    choice: {
      choiceKey: 'jx_wolong_answer',
      prompt: '面对卧龙先生考校，你如何作答？',
      options: [
        {
          id: 'people_first',
          label: '以民为本，护百姓安居为先',
          subtitle: '仁义 +3 · 获【太乙群仙露】×1 + 玄光招降符×2',
          epilogueText: '卧龙轻摇羽扇含笑点头：“仁者无敌。赠你仙露与灵符，若能在阵中折服孔明，便随你同行天下！”',
          reputationDelta: { benevolence: 3 },
          rewardItems: [
            { itemId: 'tai_yi_qun_xian', quantity: 1 },
            { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2 },
          ],
        },
        {
          id: 'strategy_first',
          label: '审时度势，合纵群雄定大局',
          subtitle: '智谋 +3 · 获洗髓丹×2 + 武学残页×3',
          epilogueText: '卧龙朗声赞叹：“胸怀天下棋局！且收下这几卷秘典，来破我这石兵八阵吧！”',
          reputationDelta: { wisdom: 3 },
          rewardItems: [
            { itemId: 'xi_sui_dan', quantity: 2 },
            { itemId: 'wu_xue_can_ye', quantity: 3 },
          ],
        },
      ],
    },
  },

  ch7_boss_pre: {
    id: 'ch7_boss_pre',
    title: '樊城重镇 · 铁壁锁关',
    chapterLabel: '第七章 · 战前对峙',
    lines: [
      {
        speaker: '荆襄铁壁大将',
        speakerTitle: '镇南守将',
        avatarKey: 'boss_jingxiang_general',
        side: 'right',
        text: '老夫镇守樊城三十载，八门金锁阵从未被人正面攻破！想要借道五丈原，先试试能不能撼动我这面玄铁重盾！',
      },
      {
        speaker: '你',
        speakerTitle: '破阵前锋',
        side: 'left',
        text: '铜墙铁壁也有缝隙——诸将备好破防与群疗丹药，今日必破八门金锁！',
      },
    ],
  },

  wz_star_choice: {
    id: 'wz_star_choice',
    title: '五丈秋风 · 七星灯前',
    chapterLabel: '第八章 · 战前抉择',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '秋风卷过五丈原，七星续命坛上主灯摇曳。你怀中的上古青铜古匣剧烈震颤，与天穹星缝共鸣。',
      },
      {
        speaker: '你',
        speakerTitle: '星台守夜',
        side: 'left',
        text: '星宿倒悬，魔障将起！在迎战四方护坛英灵之前，先借七星灵力调息备战吧——',
      },
    ],
    choice: {
      choiceKey: 'wz_star_blessing',
      prompt: '你选择如何引动七星坛的残存星辉？',
      options: [
        {
          id: 'guard_lamp',
          label: '护持主灯，泽被三军续航',
          subtitle: '仁义 +2 · 获【太乙群仙露】×2 + 九转金丹×2',
          epilogueText: '温暖星火流遍全队经脉，行囊中亦凝结出数瓶九天仙露，全员精神抖擞！',
          reputationDelta: { benevolence: 2 },
          rewardItems: [
            { itemId: 'tai_yi_qun_xian', quantity: 2 },
            { itemId: 'jiu_zhuan_jin_dan', quantity: 2 },
          ],
        },
        {
          id: 'channel_star',
          label: '引星淬兵，激发武学顿悟',
          subtitle: '威望 +2 · 获洗髓丹×2 + 武学残页×4',
          epilogueText: '万点星辉落入剑锋与秘卷之中，全队攻势锐不可当，直破护坛大阵！',
          reputationDelta: { prestige: 2 },
          rewardItems: [
            { itemId: 'xi_sui_dan', quantity: 2 },
            { itemId: 'wu_xue_can_ye', quantity: 4 },
          ],
        },
      ],
    },
  },

  ch8_boss_pre: {
    id: 'ch8_boss_pre',
    title: '五丈星落 · 裂隙魔尊降世',
    chapterLabel: '第八章 · 战前对峙',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '轰隆一声巨响，青铜古匣迸发紫金星芒，苍穹裂开一道星海缝隙，身披星陨魔甲的远古妖将踏空而降！',
      },
      {
        speaker: '星陨妖将·裂隙魔尊',
        speakerTitle: '星海守门魔将',
        avatarKey: 'boss_wuzhang_demon',
        side: 'right',
        text: '凡人竟敢擅启上古青铜匣？南天星桥之后乃九天仙境，若连我双系星陨大招都挡不住，便化作五丈原的尘土吧！',
      },
      {
        speaker: '你',
        speakerTitle: '拔剑向天',
        side: 'left',
        text: '一步一步从黑风山走到这里，岂会止步于魔障之前？全军戒备，斩妖登桥！',
      },
    ],
  },

  ch9_boss_pre: {
    id: 'ch9_boss_pre',
    title: '九天星海 · 白月光终试',
    chapterLabel: '第九章终章 · 战前对峙',
    backdropImage: '/assets/cg/cg_jiutian_xuannv.webp',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '云海翻涌，星河倒挂。走过翡翠南天星桥，白衣鎏金、执掌乱世天命的九天玄女正含笑立于云端。',
      },
      {
        speaker: '九天玄女',
        speakerTitle: '九天仙尊',
        avatarKey: 'boss_jiutian_xuannv',
        side: 'right',
        text: '久违了，远道而来的少侠。当年课间草稿纸上未写完的梦、夕阳古道上并肩作战的伙伴，今日都汇聚于此。',
      },
      {
        speaker: '九天玄女',
        speakerTitle: '九天仙尊',
        avatarKey: 'boss_jiutian_xuannv',
        side: 'right',
        text: '不必拘礼——亮出你一路修成的绝技、阵型与羁绊吧！让我亲眼见证，属于你的侠客行究竟有多耀眼！',
      },
      {
        speaker: '你',
        speakerTitle: '故梦重逢',
        side: 'left',
        text: '这一战，敬青春，也敬一路同行的每一位伙伴！玄女前辈，请赐教！',
      },
    ],
  },
};
