import {
  getQuestProgress,
  getSideQuestsByRegion,
  getStagesByRegion,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '@sanguo/core';
import { Compass, Lock, MapPin, ScrollText, Sparkles, Store, X } from 'lucide-react';
import { useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

interface WorldMapModalProps {
  open: boolean;
  onClose: () => void;
  onOpenShopAfterTravel?: () => void;
}

/** 远景未开放长线九章地标（将「九天玄女」稳稳沉淀至第九章终章星海） */
const FUTURE_LANDMARKS = [
  { id: 'guandu', name: '官渡古营', subtitle: '第五章', x: 70, y: 24 },
  { id: 'chibi', name: '赤壁古渡', subtitle: '第六章', x: 56, y: 76 },
  { id: 'xuannv', name: '九天玄女宫', subtitle: '第九章终章', x: 87, y: 81 },
];

/**
 * 全屏交互式古风手绘《三国九州世界大地图》浮窗：
 * - 底图为高清古风青绿山水羊皮纸手绘舆图（/assets/world_map.webp）
 * - 叠加高清原生中文城池印章、蜿蜒官道连线与动态奇遇事件气泡（💰云游商人 / 📜可领支线）
 */
export function WorldMapModal({ open, onClose, onOpenShopAfterTravel }: WorldMapModalProps) {
  const { gameState, doSwitchRegion } = useGameStore();
  const [focusId, setFocusId] = useState<RegionId>(gameState?.currentRegionId ?? 'heifeng');

  if (!open || !gameState) return null;

  const focusedRegion = REGIONS.find((r) => r.id === focusId) ?? REGIONS[0];
  const focusedUnlocked = isRegionUnlocked(gameState, focusedRegion.id);
  const focusedStages = getStagesByRegion(focusedRegion.id);
  const focusedCleared = focusedStages.filter((s) =>
    gameState.clearedStageIds.includes(s.id),
  ).length;
  const focusedReadyQuests = getSideQuestsByRegion(focusedRegion.id).filter(
    (q) => getQuestProgress(gameState, q).ready,
  ).length;
  const wm = gameState.wanderingMerchant;
  const wmAtFocus = Boolean(wm && wm.regionId === focusedRegion.id);

  const handleTravel = (goShop = false) => {
    if (!focusedUnlocked) {
      doSwitchRegion(focusedRegion.id);
      return;
    }
    if (gameState.currentRegionId !== focusedRegion.id) {
      doSwitchRegion(focusedRegion.id);
    }
    onClose();
    if (goShop && onOpenShopAfterTravel) {
      onOpenShopAfterTravel();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#1c2230] text-[#f8f4ec] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶部标题栏（右上角独立绝对定位 X 防误触） */}
        <div className="relative shrink-0 border-b border-[#c68b2c]/40 bg-[#151a26] px-4 py-3">
          <button
            type="button"
            aria-label="关闭世界地图"
            onClick={onClose}
            className="absolute right-2.5 top-2.5 z-10 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white hover:bg-white/20 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex flex-wrap items-center gap-2 pr-10">
            <Compass className="h-5 w-5 text-[#f4d58d]" />
            <h2 className="font-title text-lg text-[#fdf6e3]">三国九州 · 世界大地图</h2>
            <span className="text-xs text-[#b8c4d8]">点击城池查看商铺、游商奇遇并快马前往</span>
          </div>
        </div>

        {/* 中央可横向微滑浏览的古风手绘舆图画布 */}
        <div className="overflow-x-auto bg-[#131822] p-2 sm:p-3">
          <div className="relative mx-auto aspect-video min-w-[620px] max-w-full overflow-hidden rounded-xl border-2 border-[#c68b2c]/50 shadow-inner">
            <img
              src="/assets/world_map.webp"
              alt="三国九州古风世界舆图"
              className="h-full w-full select-none object-cover"
              draggable={false}
            />
            {/* 轻微边缘暗角提升印章文字对比度 */}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15" />

            {/* 官道鎏金虚线连线 */}
            <svg
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              className="pointer-events-none absolute inset-0 h-full w-full"
            >
              <path
                d="M 21 44 Q 32 50, 43 54 Q 51 42, 59 32 Q 68 38, 76 46"
                fill="none"
                stroke="#fde047"
                strokeWidth="0.7"
                strokeDasharray="1.8 1.2"
                strokeOpacity="0.9"
              />
              <path
                d="M 76 46 Q 66 64, 56 76 Q 72 80, 87 81"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="0.55"
                strokeDasharray="1.4 1.6"
                strokeOpacity="0.65"
              />
            </svg>

            {/* 四大可探索城池节点 */}
            {REGIONS.map((region) => {
              const unlocked = isRegionUnlocked(gameState, region.id);
              const isHere = gameState.currentRegionId === region.id;
              const isFocused = focusId === region.id;
              const hasMerchant = Boolean(wm && wm.regionId === region.id);
              const readyQuests = unlocked
                ? getSideQuestsByRegion(region.id).filter(
                    (q) => getQuestProgress(gameState, q).ready,
                  ).length
                : 0;

              return (
                <button
                  key={region.id}
                  type="button"
                  onClick={() => setFocusId(region.id)}
                  style={{ left: `${region.mapX}%`, top: `${region.mapY}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
                >
                  <div className="relative flex flex-col items-center">
                    {/* 动态奇遇事件悬浮气泡（云游商人 / 可领支线） */}
                    {(hasMerchant || readyQuests > 0) && (
                      <div className="mb-1 flex items-center gap-1">
                        {hasMerchant && (
                          <span className="animate-bounce rounded-full border border-amber-300 bg-amber-500 px-1.5 py-0.5 text-[10px] font-extrabold text-slate-950 shadow">
                            💰游商
                          </span>
                        )}
                        {readyQuests > 0 && (
                          <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white shadow">
                            📜{readyQuests}
                          </span>
                        )}
                      </div>
                    )}

                    {/* 城池古风圆形印章 */}
                    <div
                      className={`flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-extrabold shadow-lg transition ${
                        isFocused
                          ? 'scale-115 border-[#fde047] bg-[#b8332a] text-white ring-4 ring-amber-400/45'
                          : isHere
                            ? 'border-[#fde047] bg-[#2a6f4e] text-white'
                            : unlocked
                              ? 'border-[#f4d58d] bg-[#2b221c]/90 text-[#fdf6e3]'
                              : 'border-slate-400 bg-slate-800/85 text-slate-300'
                      }`}
                    >
                      {unlocked ? (isHere ? <MapPin className="h-4 w-4" /> : region.order) : <Lock className="h-4 w-4" />}
                    </div>

                    {/* 城池高清铭牌 */}
                    <span
                      className={`mt-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-xs font-extrabold shadow ${
                        isFocused
                          ? 'border-[#fde047] bg-[#b8332a] text-white'
                          : unlocked
                            ? 'border-[#c68b2c]/70 bg-[#191512]/90 text-[#fdf6e3]'
                            : 'border-slate-600 bg-slate-900/80 text-slate-300'
                      }`}
                    >
                      {region.name}
                    </span>
                  </div>
                </button>
              );
            })}

            {/* 远景史诗地标：赤壁古渡 & 九天玄女宫 */}
            {FUTURE_LANDMARKS.map((lm) => (
              <div
                key={lm.id}
                style={{ left: `${lm.x}%`, top: `${lm.y}%` }}
                className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 text-center"
              >
                <div className="mx-auto flex h-7 w-7 items-center justify-center rounded-full border border-sky-200/70 bg-[#131b2e]/75 text-sky-200">
                  <Sparkles className="h-3.5 w-3.5" />
                </div>
                <div className="mt-0.5 whitespace-nowrap rounded bg-[#101520]/80 px-1.5 py-0.5 text-[10px] font-bold text-sky-100">
                  {lm.name} · {lm.subtitle}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 底部当前聚焦城池情报名片与一键前往 */}
        <div className="shrink-0 border-t border-[#c68b2c]/40 bg-[#f6f0e2] p-3.5 text-[#1e1915] sm:p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-title text-lg text-[#1e1915]">{focusedRegion.name}</h3>
                <span className="rounded bg-[#2b221c] px-2 py-0.5 text-xs font-bold text-[#f4d58d]">
                  {focusedRegion.levelRange}
                </span>
                <span className="text-xs font-bold text-[#2a6f4e] tabular-nums">
                  主线 {focusedCleared}/{focusedStages.length}
                </span>
                {focusedReadyQuests > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-800">
                    <ScrollText className="h-3 w-3" />
                    可领支线 {focusedReadyQuests}
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[#4a3e33] sm:text-sm">
                {focusedRegion.description}
              </p>
              <p className="mt-1 text-xs font-semibold text-[#7a542e]">
                当地商铺与产出：{focusedRegion.specialty}
              </p>
              {wmAtFocus && wm && (
                <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                  <Sparkles className="h-3.5 w-3.5" />
                  奇遇游商【{wm.name}】正在本城摆摊扫货（剩 {wm.remainingBattles} 场战斗）！
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-wrap gap-2">
              {wmAtFocus && focusedUnlocked && (
                <button
                  type="button"
                  onClick={() => handleTravel(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-bold text-white shadow active:scale-95"
                >
                  <Store className="h-4 w-4" />
                  直奔游商扫货
                </button>
              )}
              <button
                type="button"
                disabled={!focusedUnlocked}
                onClick={() => handleTravel(false)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold shadow active:scale-95 ${
                  focusedUnlocked
                    ? 'bg-[#b8332a] text-white'
                    : 'cursor-not-allowed bg-[#c8beae] text-[#6d6256]'
                }`}
              >
                {focusedUnlocked ? (
                  <>
                    <MapPin className="h-4 w-4" />
                    {gameState.currentRegionId === focusedRegion.id ? '留在本城' : '快马前往'}
                  </>
                ) : (
                  <>
                    <Lock className="h-4 w-4" />
                    尚未解锁
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
