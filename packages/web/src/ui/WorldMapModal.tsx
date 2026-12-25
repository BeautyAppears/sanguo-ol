import {
  getQuestProgress,
  getSideQuestsByRegion,
  getStageDef,
  getStagesByRegion,
  isRegionUnlocked,
  REGIONS,
  type RegionId,
} from '@sanguo/core';
import { ArrowLeft, Compass, Lock, MapPin, ScrollText, Sparkles, Store } from 'lucide-react';
import { useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

interface WorldMapPageProps {
  onBack: () => void;
  onOpenShopAfterTravel?: () => void;
}

/**
 * 全屏一屏零滚动版《三国九州世界大地图》（完整连通一～九章全部 9 座真实城池）：
 * 取消横向滚动，采用 S 形一屏全景排布，手机竖屏与桌面宽屏均一眼直览全部 9 城、随点即达。
 */
export function WorldMapPage({ onBack, onOpenShopAfterTravel }: WorldMapPageProps) {
  const { gameState, doSwitchRegion } = useGameStore();
  const [focusId, setFocusId] = useState<RegionId>(gameState?.currentRegionId ?? 'heifeng');

  if (!gameState) return null;

  const focusedRegion = REGIONS.find((r) => r.id === focusId) ?? REGIONS[0];
  const focusedUnlocked = isRegionUnlocked(gameState, focusedRegion.id);
  const focusedStages = getStagesByRegion(focusedRegion.id);
  const focusedCleared = focusedStages.filter((s) =>
    gameState.clearedStageIds.includes(s.id),
  ).length;
  const focusedReadyQuests = focusedUnlocked
    ? getSideQuestsByRegion(focusedRegion.id).filter(
        (q) => getQuestProgress(gameState, q).ready,
      ).length
    : 0;
  const unlockHintStageName = focusedRegion.unlockRequiresStageId
    ? getStageDef(focusedRegion.unlockRequiresStageId).name
    : null;
  const wm = gameState.wanderingMerchant;
  const wmAtFocus = Boolean(wm && wm.regionId === focusedRegion.id);

  // 动态根据 9 座城池坐标生成完整 S 形官道连线（1->8 人间官道，8->9 星河仙桥）
  const mortalPath = REGIONS.slice(0, 8)
    .map((r, i) => `${i === 0 ? 'M' : 'L'} ${r.mapX} ${r.mapY}`)
    .join(' ');
  const celestialBridge = `M ${REGIONS[7].mapX} ${REGIONS[7].mapY} Q 65 86, ${REGIONS[8].mapX} ${REGIONS[8].mapY}`;

  const handleTravel = (goShop = false) => {
    if (!focusedUnlocked) {
      doSwitchRegion(focusedRegion.id);
      return;
    }
    if (gameState.currentRegionId !== focusedRegion.id) {
      doSwitchRegion(focusedRegion.id);
    }
    onBack();
    if (goShop && onOpenShopAfterTravel) {
      onOpenShopAfterTravel();
    }
  };

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#131822] text-[#f8f4ec] safe-top safe-bottom">
      <header className="shrink-0 border-b border-[#c68b2c]/40 bg-[#151a26] px-3.5 py-2.5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Compass className="h-4 w-4 shrink-0 text-[#f4d58d]" />
            <h2 className="font-title truncate text-base text-[#fdf6e3] sm:text-lg">
              三国九州 · 九州舆图
            </h2>
          </div>
          <span className="shrink-0 text-xs text-[#b8c4d8]">一～九章一屏全览</span>
        </div>
      </header>

      {/* 一屏零滚动古风手绘九州舆图画布（手机与桌面端均 100% 自适应铺满，免左右拖动） */}
      <div className="flex flex-1 min-h-0 items-center justify-center overflow-hidden bg-[#0f141e] p-2.5 sm:p-4">
        <div className="relative h-full w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-[#c68b2c]/65 bg-[#1b2230] shadow-2xl">
          <img
            src="/assets/world_map.webp"
            alt="三国九州古风世界舆图"
            className="block h-full w-full select-none object-cover object-center"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/35 via-black/10 to-black/20" />

          {/* 完整一～九章 S 形官道与星河玉桥连线 */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d={mortalPath}
              fill="none"
              stroke="#fde047"
              strokeWidth="0.85"
              strokeDasharray="2 1.4"
              strokeOpacity="0.9"
            />
            <path
              d={celestialBridge}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="0.9"
              strokeDasharray="1.6 1.3"
              strokeOpacity="0.95"
            />
          </svg>

          {/* 全部 9 座真实可交互城池节点（第一章～第九章终章，S 形错落互不遮挡） */}
          {REGIONS.map((region) => {
            const unlocked = isRegionUnlocked(gameState, region.id);
            const isHere = gameState.currentRegionId === region.id;
            const isFocused = focusId === region.id;
            const isFinale = region.id === 'jiutian';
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
                className="absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none active:scale-95"
              >
                <div className="relative flex flex-col items-center">
                  {(hasMerchant || readyQuests > 0) && (
                    <div className="mb-0.5 flex items-center gap-0.5">
                      {hasMerchant && (
                        <span className="animate-bounce rounded-full border border-amber-300 bg-amber-500 px-1 py-0.5 text-[9px] font-extrabold leading-none text-slate-950 shadow">
                          游商
                        </span>
                      )}
                      {readyQuests > 0 && (
                        <span className="rounded-full bg-rose-600 px-1 py-0.5 text-[9px] font-extrabold leading-none text-white shadow">
                          悬赏{readyQuests}
                        </span>
                      )}
                    </div>
                  )}

                  <div
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-lg transition sm:h-8 sm:w-8 ${
                      isFocused
                        ? 'scale-115 border-[#fde047] bg-[#b8332a] text-white ring-4 ring-amber-400/45'
                        : isHere
                          ? 'border-[#fde047] bg-[#2a6f4e] text-white'
                          : isFinale
                            ? unlocked
                              ? 'border-sky-300 bg-indigo-700 text-amber-200'
                              : 'border-sky-300/60 bg-slate-900/85 text-sky-200'
                            : unlocked
                              ? 'border-[#f4d58d] bg-[#2b221c]/90 text-[#fdf6e3]'
                              : 'border-slate-400 bg-slate-800/85 text-slate-300'
                    }`}
                  >
                    {unlocked ? (
                      isHere ? (
                        <MapPin className="h-3.5 w-3.5" />
                      ) : isFinale ? (
                        <Sparkles className="h-3.5 w-3.5" />
                      ) : (
                        region.order
                      )
                    ) : (
                      <Lock className="h-3 w-3" />
                    )}
                  </div>

                  <span
                    className={`mt-0.5 whitespace-nowrap rounded border px-1.5 py-0.5 text-[10px] font-extrabold leading-none shadow sm:text-[11px] ${
                      isFocused
                        ? 'border-[#fde047] bg-[#b8332a] text-white'
                        : isFinale
                          ? 'border-sky-300/70 bg-[#131b30]/92 text-sky-100'
                          : unlocked
                            ? 'border-[#c68b2c]/70 bg-[#191512]/90 text-[#fdf6e3]'
                            : 'border-slate-600 bg-slate-900/80 text-slate-300'
                    }`}
                  >
                    {region.order}·{region.name}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 底部固定高度城池名片（锁死高度，切换 1~9 章、未解锁城或游商城时上方舆图 0px 抖动） */}
      <footer className="h-[192px] shrink-0 border-t-2 border-[#c68b2c]/55 bg-[#f6f0e2] px-3.5 py-2.5 text-[#1e1915] shadow-2xl sm:h-[176px]">
        <div className="mx-auto flex h-full max-w-4xl flex-col justify-between gap-2">
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="flex flex-nowrap items-center justify-between gap-1.5">
              <div className="flex min-w-0 items-center gap-1.5">
                <span className="shrink-0 rounded bg-[#b8332a] px-1.5 py-0.5 text-[11px] font-extrabold text-white">
                  第{focusedRegion.order}章
                </span>
                <h3 className="font-title truncate text-base text-[#1e1915]">
                  {focusedRegion.name}
                </h3>
                <span className="shrink-0 rounded bg-[#2b221c] px-1.5 py-0.5 text-[11px] font-bold text-[#f4d58d] tabular-nums">
                  {focusedRegion.levelRange}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <span className="text-xs font-bold text-[#2a6f4e] tabular-nums">
                  {focusedCleared}/{focusedStages.length}关
                </span>
                {focusedReadyQuests > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-800">
                    <ScrollText className="h-3 w-3" />
                    {focusedReadyQuests}
                  </span>
                )}
              </div>
            </div>

            <p className="mt-1 line-clamp-2 text-xs leading-snug text-[#4a3e33]">
              {focusedRegion.description}
            </p>
            <p className="mt-0.5 truncate text-[11px] font-semibold text-[#7a542e]">
              特产：{focusedRegion.specialty}
            </p>
            {!focusedUnlocked && unlockHintStageName && (
              <p className="mt-0.5 truncate text-[11px] font-bold text-rose-700">
                解锁条件：先攻破【{unlockHintStageName}】
              </p>
            )}
            {wmAtFocus && wm && (
              <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-900">
                <Sparkles className="h-3 w-3 shrink-0 text-amber-600" />
                游商【{wm.name}】正在本城摆摊（余 {wm.remainingBattles} 战）
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-3 py-2 text-xs font-bold text-[#3d3227] active:scale-95 sm:px-3.5 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              返回
            </button>
            {wmAtFocus && focusedUnlocked && (
              <button
                type="button"
                onClick={() => handleTravel(true)}
                className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl bg-amber-600 px-2.5 py-2 text-xs font-extrabold text-white shadow active:scale-95 sm:text-sm"
              >
                <Store className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                游商扫货
              </button>
            )}
            <button
              type="button"
              disabled={!focusedUnlocked}
              onClick={() => handleTravel(false)}
              className={`inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-extrabold shadow active:scale-95 sm:text-sm ${
                focusedUnlocked
                  ? 'bg-[#b8332a] text-white'
                  : 'cursor-not-allowed bg-[#c8beae] text-[#6d6256]'
              }`}
            >
              {focusedUnlocked ? (
                <>
                  <MapPin className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  {gameState.currentRegionId === focusedRegion.id ? '留在本城' : '快马前往'}
                </>
              ) : (
                <>
                  <Lock className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  尚未解锁
                </>
              )}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
