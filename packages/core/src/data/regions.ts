import type { RegionDef, RegionId } from '../types/index.js';

/** 三国州郡大地图（黑风山麓 → 小沛城 → 虎牢关 → 许昌城） */
export const REGIONS: RegionDef[] = [
  {
    id: 'heifeng',
    order: 1,
    name: '黑风山麓',
    subtitle: '拜师起手 · 乱世初起',
    levelRange: 'Lv.1 ~ 4',
    description: '初入江湖拜师得双盗贼之地，盘踞着草寇、黄巾斥候、四方英杰与黑风大当家。',
    mapX: 21,
    mapY: 44,
    specialty: '基础五槽装备 · 初级招降符 · 洗髓丹',
  },
  {
    id: 'xiaopei',
    order: 2,
    name: '小沛城',
    subtitle: '徐州风云 · 辕门试炼',
    levelRange: 'Lv.5 ~ 7',
    description: '徐州兵家必争重镇，高顺陷阵营与淮南大将纪灵在此对峙，危机与奇遇并存。',
    mapX: 43,
    mapY: 54,
    unlockRequiresStageId: 'ch1_stage4_boss',
    specialty: '可招降【高顺·陷阵营】· 蓝品战靴/护腕/亮银枪',
  },
  {
    id: 'hulao',
    order: 3,
    name: '虎牢关',
    subtitle: '群雄讨董 · 战神试炼',
    levelRange: 'Lv.8 ~ 10',
    description: '一夫当关万夫莫开的天下雄关，直面西凉铁骑与虎牢战神吕布残影的终极破招考验！',
    mapX: 59,
    mapY: 32,
    unlockRequiresStageId: 'xp_stage3_boss',
    specialty: '紫品玄铁画戟/重甲/赤兔战靴 · 大量洗髓丹',
  },
  {
    id: 'xuchang',
    order: 4,
    name: '许昌城',
    subtitle: '挟天子令诸侯 · 权谋暗流',
    levelRange: 'Lv.11 ~ 15',
    description: '曹魏都城戒备森严，谋臣如雨、猛将如云，暗阁中似乎还封存着一桩牵动九州气运的旧案。',
    mapX: 76,
    mapY: 46,
    unlockRequiresStageId: 'hl_stage3_boss',
    specialty: '金品【青釭神剑 / 绝世仙袍】· 高阶技能书',
  },
];

export const REGION_MAP: Record<RegionId, RegionDef> = {
  heifeng: REGIONS[0],
  xiaopei: REGIONS[1],
  hulao: REGIONS[2],
  xuchang: REGIONS[3],
};

export function getRegionDef(regionId: RegionId): RegionDef {
  return REGION_MAP[regionId] ?? REGIONS[0];
}
