/**
 * 全部 27 位角色的高清透明背景 Q 版立绘 WebP 清单（位于 public/assets/chibi/<key>.webp）。
 * 未在清单中的未来扩展角色会自动回退到程序化占位绘制，保证不缺图。
 */
export const READY_CHIBI_KEYS = new Set<string>([
  'hero_warrior',
  'hero_strategist',
  'hero_healer',
  'hero_ranger',
  'unit_bandit_alpha',
  'unit_bandit_beta',
  'unit_thug',
  'unit_yellow_scout',
  'unit_acolyte',
  'unit_wei_xunyou',
  'unit_shu_guanping',
  'unit_wu_lubo',
  'unit_qun_jushu',
  'unit_heifeng_guard',
  'boss_heifeng_lord',
  'unit_gaoshun',
  'boss_jiling',
  'boss_lvbu_shadow',
  'boss_xuchang_envoy',
  'boss_yanliang',
  'unit_zhouyu',
  'boss_caowei_admiral',
  'unit_zhaoyun',
  'unit_wolong',
  'boss_jingxiang_general',
  'boss_wuzhang_demon',
  'boss_jiutian_xuannv',
]);

/**
 * 原图自然面朝左侧的 Q 版立绘清单（经 27 张立绘逐张核对）。
 * 我方站左侧需面朝右、敌方站右侧需面朝左，未列出的立绘默认原图朝右。
 */
export const LEFT_FACING_CHIBI_KEYS = new Set<string>([
  'unit_acolyte',
  'unit_thug',
  'unit_shu_guanping',
  'unit_qun_jushu',
  'boss_heifeng_lord',
  'boss_yanliang',
  'unit_wolong',
  'boss_jingxiang_general',
  'boss_wuzhang_demon',
  'boss_jiutian_xuannv',
]);

/** 根据立绘原图朝向与敌我阵营，判断是否需要水平翻转以保证角色始终正面迎敌 */
export function shouldFlipChibiX(textureKey: string, side: 'ally' | 'enemy'): boolean {
  const nativeFacing: 'left' | 'right' = LEFT_FACING_CHIBI_KEYS.has(textureKey) ? 'left' : 'right';
  const desiredFacing: 'left' | 'right' = side === 'ally' ? 'right' : 'left';
  return nativeFacing !== desiredFacing;
}

export interface ChibiSpriteSheetMeta {
  sheetKey: string;
  url: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  frameRate: number;
  /** 可选自定义帧序（如让眨眼帧隔一拍出现一次，更自然） */
  frameSequence?: number[];
}

function makeWindSheet(key: string): ChibiSpriteSheetMeta {
  return {
    sheetKey: `${key}_idle_sheet`,
    url: `/assets/chibi/${key}_idle_sheet.webp`,
    frameWidth: 512,
    frameHeight: 512,
    frameCount: 4,
    frameRate: 6.5,
    // 下盘稳如磐石，披风/发带/流苏连绵大风波浪循环，每隔一拍冷峻瞬眨眼一次
    frameSequence: [0, 1, 3, 1, 0, 1, 2, 3],
  };
}

/**
 * 拥有多帧待机精灵表（Sprite Sheet）的重点角色清单：
 * 凡登记于此的角色在战场中自动以 Phaser 原生帧动画演绎待机（披风飘动/呼吸/武器微晃），其余保持单图演出。
 */
export const CHIBI_IDLE_SHEETS: Record<string, ChibiSpriteSheetMeta> = {
  unit_zhaoyun: {
    ...makeWindSheet('unit_zhaoyun'),
    url: '/assets/chibi/unit_zhaoyun_idle_sheet.webp?v=3',
  },
  hero_warrior: makeWindSheet('hero_warrior'),
  hero_strategist: makeWindSheet('hero_strategist'),
  hero_healer: makeWindSheet('hero_healer'),
  hero_ranger: makeWindSheet('hero_ranger'),
  unit_wolong: makeWindSheet('unit_wolong'),
  unit_zhouyu: makeWindSheet('unit_zhouyu'),
  unit_gaoshun: makeWindSheet('unit_gaoshun'),
  unit_shu_guanping: makeWindSheet('unit_shu_guanping'),
  unit_wei_xunyou: makeWindSheet('unit_wei_xunyou'),
  unit_wu_lubo: makeWindSheet('unit_wu_lubo'),
  unit_qun_jushu: makeWindSheet('unit_qun_jushu'),
  unit_acolyte: makeWindSheet('unit_acolyte'),
  unit_bandit_alpha: makeWindSheet('unit_bandit_alpha'),
  unit_bandit_beta: makeWindSheet('unit_bandit_beta'),
  boss_jiutian_xuannv: makeWindSheet('boss_jiutian_xuannv'),
  boss_lvbu_shadow: makeWindSheet('boss_lvbu_shadow'),
  boss_heifeng_lord: makeWindSheet('boss_heifeng_lord'),
  boss_jiling: makeWindSheet('boss_jiling'),
  boss_xuchang_envoy: makeWindSheet('boss_xuchang_envoy'),
  boss_yanliang: makeWindSheet('boss_yanliang'),
  boss_caowei_admiral: makeWindSheet('boss_caowei_admiral'),
  boss_jingxiang_general: makeWindSheet('boss_jingxiang_general'),
  boss_wuzhang_demon: makeWindSheet('boss_wuzhang_demon'),
  unit_heifeng_guard: makeWindSheet('unit_heifeng_guard'),
  unit_thug: makeWindSheet('unit_thug'),
  unit_yellow_scout: makeWindSheet('unit_yellow_scout'),
};

export function getChibiAssetUrl(textureKey: string): string | null {
  if (!READY_CHIBI_KEYS.has(textureKey)) return null;
  return `/assets/chibi/${textureKey}.webp`;
}
