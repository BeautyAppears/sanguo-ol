/**
 * 兼容所有移动端 WebView / 旧版 Safari 的纯数据深拷贝。
 * 项目中 GameState / BattleState 均为纯可序列化对象，避免依赖部分老浏览器缺失的 structuredClone。
 */
export function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
