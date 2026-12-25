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

export function getChibiAssetUrl(textureKey: string): string | null {
  if (!READY_CHIBI_KEYS.has(textureKey)) return null;
  return `/assets/chibi/${textureKey}.webp`;
}
