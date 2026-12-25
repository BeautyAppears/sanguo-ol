import type { PlayerReputation } from '../types/index.js';
import type { BondStatPct } from './bonds.js';

export interface EncounterOptionOutcome {
  epilogue: string;
  goldDelta?: number;
  items?: Array<{ itemId: string; quantity: number }>;
  reputationDelta?: Partial<PlayerReputation>;
}

export interface EncounterOptionDef {
  id: string;
  label: string;
  subtitle: string;
  /** 选择此项需要支付的铜钱成本（不足时按钮置灰提示） */
  costGold?: number;
  /** 可用于赌手气或奇遇分支的动态结算函数 */
  resolve: (rng: () => number) => EncounterOptionOutcome;
}

export interface JianghuEncounterDef {
  id: string;
  title: string;
  tag: string;
  description: string;
  options: EncounterOptionDef[];
}

export interface ReputationTierInfo {
  key: keyof PlayerReputation;
  name: string;
  auraName: string;
  value: number;
  tier: 0 | 1 | 2 | 3;
  nextThreshold: number | null;
  bonusText: string;
}

const REP_THRESHOLDS = [30, 80, 150] as const;

function calcTier(value: number): { tier: 0 | 1 | 2 | 3; nextThreshold: number | null } {
  if (value >= REP_THRESHOLDS[2]) return { tier: 3, nextThreshold: null };
  if (value >= REP_THRESHOLDS[1]) return { tier: 2, nextThreshold: REP_THRESHOLDS[2] };
  if (value >= REP_THRESHOLDS[0]) return { tier: 1, nextThreshold: REP_THRESHOLDS[1] };
  return { tier: 0, nextThreshold: REP_THRESHOLDS[0] };
}

/**
 * 计算三维江湖声望（仁义 / 威望 / 智谋）所激活的全队侠名光环加成：
 * - 仁义（侠骨丹心）：生命 +2% / +5% / +8%
 * - 威望（名震九州）：攻击 +2% / +5% / +8%
 * - 智谋（运筹帷幄）：真气 +4% / +8% / +12%、速度 +1% / +2% / +3%
 */
export function computeReputationBonus(rep?: PlayerReputation): {
  totalPct: Required<BondStatPct>;
  tiers: ReputationTierInfo[];
} {
  const safe: PlayerReputation = {
    benevolence: Math.max(0, rep?.benevolence ?? 0),
    prestige: Math.max(0, rep?.prestige ?? 0),
    wisdom: Math.max(0, rep?.wisdom ?? 0),
  };

  const ben = calcTier(safe.benevolence);
  const pre = calcTier(safe.prestige);
  const wis = calcTier(safe.wisdom);

  const hpPct = [0, 0.02, 0.05, 0.08][ben.tier];
  const atkPct = [0, 0.02, 0.05, 0.08][pre.tier];
  const mpPct = [0, 0.04, 0.08, 0.12][wis.tier];
  const spdPct = [0, 0.01, 0.02, 0.03][wis.tier];

  return {
    totalPct: {
      maxHp: hpPct,
      maxMp: mpPct,
      atk: atkPct,
      def: 0,
      spd: spdPct,
    },
    tiers: [
      {
        key: 'benevolence',
        name: '仁义',
        auraName: '侠骨丹心',
        value: safe.benevolence,
        tier: ben.tier,
        nextThreshold: ben.nextThreshold,
        bonusText: hpPct > 0 ? `全队生命 +${Math.round(hpPct * 100)}%` : '30点激活生命 +2%',
      },
      {
        key: 'prestige',
        name: '威望',
        auraName: '名震九州',
        value: safe.prestige,
        tier: pre.tier,
        nextThreshold: pre.nextThreshold,
        bonusText: atkPct > 0 ? `全队攻击 +${Math.round(atkPct * 100)}%` : '30点激活攻击 +2%',
      },
      {
        key: 'wisdom',
        name: '智谋',
        auraName: '运筹帷幄',
        value: safe.wisdom,
        tier: wis.tier,
        nextThreshold: wis.nextThreshold,
        bonusText:
          mpPct > 0
            ? `全队真气 +${Math.round(mpPct * 100)}% · 速 +${Math.round(spdPct * 100)}%`
            : '30点激活真气 +4% · 速 +1%',
      },
    ],
  };
}

/** 8 个三国风味随机江湖微奇遇库（声望成长 + 丹药/洗髓/残页/招降符惊喜反馈） */
export const JIANGHU_ENCOUNTERS: JianghuEncounterDef[] = [
  {
    id: 'enc_escort_caravan',
    title: '官道劫镖',
    tag: '江湖行侠',
    description:
      '城外官道扬起烟尘，一队押运药材的商队正遭山贼围困，镖头高呼求助；山贼头目却丢来一袋铜钱示意你别多管闲事。',
    options: [
      {
        id: 'help',
        label: '拔刀相助，护送商队',
        subtitle: '仁义大幅提升 · 获赠上等丹药与谢银',
        resolve: () => ({
          epilogue: '你率队三两下击退草寇！镖头拱手拜谢，赠予大还丹与一包盘缠，沿途百姓交口称赞。',
          goldDelta: 120,
          items: [{ itemId: 'da_huan_dan', quantity: 2 }],
          reputationDelta: { benevolence: 16, prestige: 6 },
        }),
      },
      {
        id: 'seize',
        label: '驱贼收缴赃银',
        subtitle: '威望提升 · 获丰厚铜钱赏银',
        resolve: () => ({
          epilogue: '你一声断喝震退山贼，顺手没收了贼人留下的不义之财，江湖人称你行事雷厉风行。',
          goldDelta: 260,
          reputationDelta: { prestige: 14 },
        }),
      },
    ],
  },
  {
    id: 'enc_veteran_drink',
    title: '酒肆落魄老兵',
    tag: '市井奇遇',
    description:
      '驿馆街角坐着一位满身旧伤的老兵，捧着空酒碗喃喃自语着当年随名将征战沙场的招降秘法。',
    options: [
      {
        id: 'treat',
        label: '花 120 铜请老兵畅饮',
        subtitle: '耗 120 铜 · 仁义大涨 · 获稀缺招降符与残页',
        costGold: 120,
        resolve: () => ({
          epilogue: '老兵痛饮三大碗后热泪盈眶，从怀中掏出珍藏多年的玄光招降符与破旧武学笔记相赠！',
          items: [
            { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 1 },
            { itemId: 'wu_xue_can_ye', quantity: 2 },
          ],
          reputationDelta: { benevolence: 15 },
        }),
      },
      {
        id: 'learn',
        label: '虚心请教破阵兵法',
        subtitle: '零花费 · 智谋提升 · 得武学残页',
        resolve: () => ({
          epilogue: '老兵以筷为兵在桌上推演阵法，你茅塞顿开，抄录下两页精妙招式心得。',
          items: [{ itemId: 'wu_xue_can_ye', quantity: 2 }],
          reputationDelta: { wisdom: 15 },
        }),
      },
    ],
  },
  {
    id: 'enc_chess_pavilion',
    title: '古亭残局对弈',
    tag: '智谋考验',
    description:
      '青石凉亭内一位白须隐士摆下一局“赤壁连环”残棋，笑言：“能破此局者，赠洗髓灵丹一颗！”',
    options: [
      {
        id: 'solve',
        label: '静心推演，舍卒保车破局',
        subtitle: '智谋大涨 · 稳获洗髓丹 ×1',
        resolve: () => ({
          epilogue: '落子声清脆回荡，隐士抚须大笑：“好一个声东击西！”当即奉上珍贵洗髓丹。',
          items: [{ itemId: 'xi_sui_dan', quantity: 1 }],
          reputationDelta: { wisdom: 18 },
        }),
      },
      {
        id: 'spar',
        label: '以武会友，演练剑招助兴',
        subtitle: '威望提升 · 获赏银 220 铜',
        resolve: () => ({
          epilogue: '你抱拳起势演了一套凌厉招法，隐士拍案叫绝，赠你游历盘缠并广传你的侠名。',
          goldDelta: 220,
          reputationDelta: { prestige: 16 },
        }),
      },
    ],
  },
  {
    id: 'enc_bronze_box',
    title: '黑市神秘青铜盒',
    tag: '手气盲盒',
    description:
      '夜市拐角有神秘行脚商压低声音叫卖一只封蜡青铜盒：“只需 160 铜，开出洗髓神丹还是空盒全凭侠士气运！”',
    options: [
      {
        id: 'gamble',
        label: '花 160 铜开盒拼手气！',
        subtitle: '耗 160 铜 · 高概率暴赚洗髓丹 / 残页 / 铜钱',
        costGold: 160,
        resolve: (rng) => {
          const r = rng();
          if (r < 0.35) {
            return {
              epilogue: '✨ 鸿运当头！蜡封一掀霞光微闪，盒内竟躺着 2 颗稀缺【洗髓丹】！',
              items: [{ itemId: 'xi_sui_dan', quantity: 2 }],
              reputationDelta: { prestige: 10 },
            };
          }
          if (r < 0.72) {
            return {
              epilogue: '开盒得一卷古旧秘本与一袋碎银，整理出 3 张【武学残页】与 180 铜钱，稳赚不赔！',
              goldDelta: 180,
              items: [{ itemId: 'wu_xue_can_ye', quantity: 3 }],
              reputationDelta: { wisdom: 10 },
            };
          }
          return {
            epilogue: '盒内藏着 1 张【玄光招降符】与 2 颗【大还丹】，虽非绝世神宝却也颇为实用。',
            items: [
              { itemId: 'zhong_ji_zhao_xiang_fu', quantity: 1 },
              { itemId: 'da_huan_dan', quantity: 2 },
            ],
            reputationDelta: { prestige: 8 },
          };
        },
      },
      {
        id: 'inspect',
        label: '识破夹层机关，淡然离去',
        subtitle: '智谋提升 · 捡漏小赏 90 铜',
        resolve: () => ({
          epilogue: '你一眼看穿摊主盒底暗扣，行脚商心虚陪笑，赶忙塞给你 90 铜封口费溜之大吉。',
          goldDelta: 90,
          reputationDelta: { wisdom: 14 },
        }),
      },
    ],
  },
  {
    id: 'enc_herbalist',
    title: '采药郎中遇险',
    tag: '悬壶济世',
    description:
      '山林小径上，一位背着竹篓的青囊郎中不慎扭伤脚踝，竹篓散落一地珍贵草药，林中还传来野狼低嚎。',
    options: [
      {
        id: 'escort',
        label: '拾药护送郎中回城',
        subtitle: '仁义大涨 · 获群体疗伤神药',
        resolve: () => ({
          epilogue: '你背起药篓稳妥护送郎中进城，郎中感激涕零，当场为你炼制了一包【玉露回春散】！',
          items: [{ itemId: 'yu_lu_hui_chun', quantity: 1 }],
          reputationDelta: { benevolence: 18 },
        }),
      },
      {
        id: 'hunt',
        label: '先入林驱狼除患',
        subtitle: '威望提升 · 获残页 ×2 与 140 铜',
        resolve: () => ({
          epilogue: '你顺藤摸瓜清剿了作乱狼群，附近猎户纷纷竖起大拇指，赠你干粮盘缠与武学残页。',
          goldDelta: 140,
          items: [{ itemId: 'wu_xue_can_ye', quantity: 2 }],
          reputationDelta: { prestige: 15, benevolence: 6 },
        }),
      },
    ],
  },
  {
    id: 'enc_riddle_scholar',
    title: '花灯三国猜谜',
    tag: '趣味灯谜',
    description:
      '城中书生挂出一盏走马花灯，题面写着：“长坂坡前单骑救主、七进七出浑身是胆者，乃何方名将？”',
    options: [
      {
        id: 'zhaoyun',
        label: '答：常山赵子龙（赵云）',
        subtitle: '答对赠洗髓丹 ×1 + 180 铜 + 智谋大涨',
        resolve: () => ({
          epilogue: '书生抚掌大赞：“好见识！常山赵子龙一身是胆！”当场奉上花灯头奖洗髓丹与彩头铜钱！',
          goldDelta: 180,
          items: [{ itemId: 'xi_sui_dan', quantity: 1 }],
          reputationDelta: { wisdom: 20 },
        }),
      },
      {
        id: 'zhouyu',
        label: '答：江东美周郎（周瑜）',
        subtitle: '选错亦可获安慰茶钱',
        resolve: () => ({
          epilogue: '书生微笑摇头：“美周郎乃赤壁火攻名帅，长坂坡七进七出当属赵子龙！赠少侠些许茶钱共勉。”',
          goldDelta: 70,
          reputationDelta: { wisdom: 5 },
        }),
      },
      {
        id: 'gaoshun',
        label: '答：陷阵营高顺',
        subtitle: '选错亦可获安慰茶钱',
        resolve: () => ({
          epilogue: '书生笑道：“高顺统领陷阵营确系猛将，不过单骑救主乃是赵云！赠少侠些许茶钱权作交友。”',
          goldDelta: 70,
          reputationDelta: { prestige: 5 },
        }),
      },
    ],
  },
  {
    id: 'enc_grain_cart',
    title: '驿道粮车陷泥',
    tag: '义薄云天',
    description:
      '一场急雨过后，运送赈灾谷物的木车深深陷进泥坑，老农急得团团转，后面排起了长队。',
    options: [
      {
        id: 'push',
        label: '率全队合力推车脱困',
        subtitle: '仁义/威望双涨 · 得还魂散 ×1 + 130 铜',
        resolve: () => ({
          epilogue: '众人齐声呼号一鼓作气将粮车推出泥沼，老农千恩万谢，赠你祖传【还魂散】与谢礼。',
          goldDelta: 130,
          items: [{ itemId: 'huan_hun_san', quantity: 1 }],
          reputationDelta: { benevolence: 14, prestige: 10 },
        }),
      },
      {
        id: 'command',
        label: '铺木垫石巧施杠杆之术',
        subtitle: '智谋提升 · 得残页 ×2 + 120 铜',
        resolve: () => ({
          epilogue: '你指挥众人垫木借力，不费吹灰之力便抬起车轮，围观商客无不钦佩你的谋略。',
          goldDelta: 120,
          items: [{ itemId: 'wu_xue_can_ye', quantity: 2 }],
          reputationDelta: { wisdom: 16, benevolence: 6 },
        }),
      },
    ],
  },
  {
    id: 'enc_moonlight_duel',
    title: '月夜侠客论剑',
    tag: '武林切磋',
    description:
      '清辉洒满城郊古道，一名蒙面游侠抱剑拦路，眼中并无杀意，只道：“久闻少侠破阵有方，可愿借月色切磋三招？”',
    options: [
      {
        id: 'duel',
        label: '欣然接招，痛快过招！',
        subtitle: '威望大涨 · 获武学残页 ×3',
        resolve: () => ({
          epilogue: '三招拆罢剑风四溢！蒙面侠客大笑收剑：“痛快！这三张武学残页留在你手中才算得其所哉！”',
          items: [{ itemId: 'wu_xue_can_ye', quantity: 3 }],
          reputationDelta: { prestige: 18 },
        }),
      },
      {
        id: 'talk',
        label: '以茶代酒，坐而论道',
        subtitle: '智谋/仁义双涨 · 获洗髓丹 ×1',
        resolve: () => ({
          epilogue: '二人席地畅谈破招控场之道直至夜深，侠客临别相赠一颗【洗髓丹】，约定他日九州再会。',
          items: [{ itemId: 'xi_sui_dan', quantity: 1 }],
          reputationDelta: { wisdom: 12, benevolence: 10 },
        }),
      },
    ],
  },
];

export function getEncounterDef(encounterId?: string | null): JianghuEncounterDef | null {
  if (!encounterId) return null;
  return JIANGHU_ENCOUNTERS.find((e) => e.id === encounterId) ?? null;
}

/** 随机抽取一条江湖微奇遇（尽量避开最近刚触发过的 3 条，保证新鲜感） */
export function pickRandomEncounter(
  recentIds: string[] = [],
  rng: () => number = Math.random,
): JianghuEncounterDef {
  const recentSet = new Set(recentIds.slice(-3));
  const freshPool = JIANGHU_ENCOUNTERS.filter((e) => !recentSet.has(e.id));
  const pool = freshPool.length > 0 ? freshPool : JIANGHU_ENCOUNTERS;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}
