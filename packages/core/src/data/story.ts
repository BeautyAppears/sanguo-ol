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
        text: '【第四章·许昌暗流 完】你已打通当前全部四章主线！不妨前往【过关斩将 · 爬塔】磨炼无双/神品与化境绝学，迎接后续第五章「官渡鏖战」直至第九章终章！',
      },
    ],
  },
};
