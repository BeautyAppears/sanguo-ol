import type { StorySceneDef } from '../types/index.js';

export const STORY_SCENES: Record<string, StorySceneDef> = {
  prologue_mentor: {
    id: 'prologue_mentor',
    title: '乱世初逢 · 拜师得双贼',
    chapterLabel: '序章',
    lines: [
      {
        speaker: '旁白',
        side: 'center',
        text: '东汉末年，黄巾四起。你孤身闯荡江湖，刚出村口就被几名剪径草寇打得灰头土脸、步履维艰……',
      },
      {
        speaker: '神秘游侠',
        speakerTitle: '江湖前辈',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '哈哈哈，小兄弟这身法……属实有点下饭啊。一个人磨一只草寇磨半天，什么时候才能打到黑风寨？',
      },
      {
        speaker: '你',
        speakerTitle: '初入乱世',
        side: 'left',
        text: '前辈莫笑！我刚入江湖，身边连个帮手都没有，实在力不从心……',
      },
      {
        speaker: '神秘游侠',
        speakerTitle: '师父',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '看你眼里倒是有股不服输的劲儿。有缘便是缘——可愿拜我为师？',
      },
      {
        speaker: '神秘游侠',
        speakerTitle: '师父',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '别光愣着！这两名【绿林盗贼】是我早年收服的快手，先送你当左右手。有他俩开道，前期攻关速度能快上一大截！',
      },
      {
        speaker: '绿林飞贼·疾风',
        speakerTitle: '随从入队',
        avatarKey: 'unit_bandit_alpha',
        side: 'left',
        text: '小少侠放心！俺和影刃出手最利索，【疾风双刺】保准让那些毛贼连还手的机会都没有！',
      },
      {
        speaker: '神秘游侠',
        speakerTitle: '师父',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '还有两句嘱托切记：其一，后面碰上主线大 BOSS 硬拼是过不去的，多去招降魏蜀吴群雄的能人，用沉默、眩晕、画地成牢断他大招；其二，逛集市买东西千万睁大眼核对数量，莫被黑心标题党坑了钱！',
      },
    ],
  },

  scam_exposed_easter_egg: {
    id: 'scam_exposed_easter_egg',
    title: '明察秋毫 · 揭穿黑心摊主',
    chapterLabel: '江湖彩蛋',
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
        text: '好个惯犯钱多宝，竟专挑热血少年下手！即刻查封黑心摊位！少侠明察秋毫，这枚【玄光招降符】与赏银请务必收下，今后本集市每笔交易皆强制核对单价与数量！',
      },
    ],
  },

  chapter1_epilogue: {
    id: 'chapter1_epilogue',
    title: '玉符现世 · 九天玄女之谜',
    chapterLabel: '第一章终',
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
        text: '黑风大当家倒下之际，怀中滚落出一枚流转着清冷星辉的古老玉符，上面隐约浮现出四个篆字——【九天玄女】。',
      },
      {
        speaker: '游侠师父（飞鸽传书）',
        speakerTitle: '师父',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '徒儿干得漂亮！看来你已经真正领悟了“控场断大、舍命配合”的回合制精髓。这枚玄女玉符绝非寻常黄巾妖物，背后恐牵扯三国乱世之上的九天秘辛……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '【黑风山麓 破关！】三国大地图已为你敞开——即刻移师【小沛城】，结交高顺陷阵营、迎战淮南猛将纪灵！',
      },
    ],
  },

  xiaopei_epilogue: {
    id: 'xiaopei_epilogue',
    title: '辕门定局 · 挥师虎牢',
    chapterLabel: '小沛城终',
    lines: [
      {
        speaker: '纪灵·三尖猛将',
        speakerTitle: '败阵收兵',
        avatarKey: 'boss_jiling',
        side: 'right',
        text: '好个懂得抢先手断我刀势的奇才！小沛既不可夺，某且退兵……但前方虎牢关上的那位战神残影，可远比我棘手百倍！',
      },
      {
        speaker: '游侠师父（飞鸽传书）',
        speakerTitle: '师父',
        avatarKey: 'hero_ranger',
        side: 'right',
        text: '徒儿干得漂亮！接下来前往【虎牢关】前，记得把五槽装备穿齐、用洗髓丹给主力随从升升品质——战神吕布的大招可不是闹着玩的！',
      },
    ],
  },

  hulao_epilogue: {
    id: 'hulao_epilogue',
    title: '虎牢扬威 · 剑指许昌',
    chapterLabel: '虎牢关终',
    lines: [
      {
        speaker: '虎牢战神·吕布残影',
        speakerTitle: '战意消散',
        avatarKey: 'boss_lvbu_shadow',
        side: 'right',
        text: '痛快！能接连破我无双画戟、又敢以命换命与我硬拼者，天下寥寥！去【许昌城】吧，真正拨弄乱世棋局的人，藏在天命密阁之中……',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '虎牢关战意散去，怀中的玄女玉符竟骤然发烫，隐隐指向东南方的曹魏都城——【许昌城】已正式解锁！',
      },
    ],
  },

  xuchang_epilogue: {
    id: 'xuchang_epilogue',
    title: '星辉照天 · 九天玄女之约',
    chapterLabel: '许昌城终',
    lines: [
      {
        speaker: '许昌·玄女秘使',
        speakerTitle: '收圭赞叹',
        avatarKey: 'boss_xuchang_envoy',
        side: 'right',
        text: '以凡人之躯，集魏蜀吴群雄之智破我九天星陨阵……你确有资格面见真主。这半枚星辰玉圭便交予你了。',
      },
      {
        speaker: '旁白',
        side: 'center',
        text: '两枚玉符轰然合璧，一道清冷玄光直冲霄汉！遥远星海之上，【九天玄女】的真容似乎正在云端凝望这场乱世……后续【赤壁古战场】与【终章·九天玄女宫】敬请期待！',
      },
    ],
  },
};
