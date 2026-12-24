/**
 * 全部 19 位角色的高清透明背景 Q 版立绘 WebP 清单（位于 public/assets/chibi/<key>.webp）。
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
]);

export function getChibiAssetUrl(textureKey: string): string | null {
  if (!READY_CHIBI_KEYS.has(textureKey)) return null;
  return `/assets/chibi/${textureKey}.webp`;
}
