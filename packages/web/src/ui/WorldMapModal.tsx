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
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

interface WorldMapPageProps {
  onBack: () => void;
  onOpenShopAfterTravel?: () => void;
}

/**
 * 全屏独立子页面版《三国九州世界大地图》（完整连通一～九章全部 9 座真实城池）：
 * 1.黑风山麓 → 2.小沛城 → 3.虎牢关 → 4.许昌城 → 5.官渡古营 → 6.赤壁古渡 → 7.荆襄古郡 → 8.五丈原 → 9.九天玄女宫
 */
export function WorldMapPage({ onBack, onOpenShopAfterTravel }: WorldMapPageProps) {
  const { gameState, doSwitchRegion } = useGameStore();
  const [focusId, setFocusId] = useState<RegionId>(gameState?.currentRegionId ?? 'heifeng');
  const scrollerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || !gameState) return;
    const region = REGIONS.find((r) => r.id === (gameState.currentRegionId ?? 'heifeng'));
    if (!region) return;
    const targetLeft = Math.max(0, (el.scrollWidth * region.mapX) / 100 - el.clientWidth / 2);
    el.scrollTo({ left: targetLeft, behavior: 'auto' });
  }, [gameState?.currentRegionId]);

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

  // 动态根据 9 座城池坐标生成完整官道连线（1->8 人间官道，8->9 星河仙桥）
  const mortalPath = REGIONS.slice(0, 8)
    .map((r, i) => `${i === 0 ? 'M' : 'L'} ${r.mapX} ${r.mapY}`)
    .join(' ');
  const celestialBridge = `M ${REGIONS[7].mapX} ${REGIONS[7].mapY} Q 54 88, ${REGIONS[8].mapX} ${REGIONS[8].mapY}`;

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
      <header className="shrink-0 border-b border-[#c68b2c]/40 bg-[#151a26] px-4 py-2.5">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <Compass className="h-5 w-5 shrink-0 text-[#f4d58d]" />
            <h2 className="font-title truncate text-base text-[#fdf6e3] sm:text-lg">
              三国九州 · 九章世界大地图
            </h2>
          </div>
          <span className="shrink-0 text-xs text-[#b8c4d8]">一～九章全连通 · 左右滑动</span>
        </div>
      </header>

      {/* 古风手绘九州舆图画布 */}
      <div
        ref={scrollerRef}
        className="flex flex-1 min-h-0 items-center overflow-x-auto overflow-y-auto bg-[#0f141e] p-3 sm:justify-center sm:p-4"
      >
        <div className="relative h-[360px] w-[640px] shrink-0 overflow-hidden rounded-2xl border-2 border-[#c68b2c]/65 bg-[#1b2230] shadow-2xl sm:h-[450px] sm:w-[800px]">
          <img
            src="/assets/world_map.webp"
            alt="三国九州古风世界舆图"
            className="block h-full w-full select-none object-cover"
            draggable={false}
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-black/15" />

          {/* 完整一～九章官道与星河玉桥连线 */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <path
              d={mortalPath}
              fill="none"
              stroke="#fde047"
              strokeWidth="0.68"
              strokeDasharray="1.8 1.2"
              strokeOpacity="0.92"
            />
            <path
              d={celestialBridge}
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="0.7"
              strokeDasharray="1.5 1.3"
              strokeOpacity="0.9"
            />
          </svg>

          {/* 全部 9 座真实可交互城池节点（第一章～第九章终章） */}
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
                className="absolute -translate-x-1/2 -translate-y-1/2 focus:outline-none"
              >
                <div className="relative flex flex-col items-center">
                  {(hasMerchant || readyQuests > 0) && (
                    <div className="mb-0.5 flex items-center gap-1">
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

                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-extrabold shadow-lg transition ${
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
                      <Lock className="h-3.5 w-3.5" />
                    )}
                  </div>

                  <span
                    className={`mt-0.5 whitespace-nowrap rounded border px-1.5 py-0.5 text-[11px] font-extrabold leading-none shadow ${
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

      {/* 底部选中城池名片 + 单手返回与前往 */}
      <footer className="shrink-0 border-t-2 border-[#c68b2c]/55 bg-[#f6f0e2] px-3.5 py-3 text-[#1e1915] shadow-2xl">
        <div className="mx-auto max-w-4xl space-y-2.5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-[#b8332a] px-1.5 py-0.5 text-xs font-extrabold text-white">
                第 {focusedRegion.order} 章
              </span>
              <h3 className="font-title text-base text-[#1e1915] sm:text-lg">{focusedRegion.name}</h3>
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
            <p className="mt-1 text-xs leading-relaxed text-[#4a3e33]">{focusedRegion.description}</p>
            <p className="mt-0.5 text-xs font-semibold text-[#7a542e]">
              特产与商铺：{focusedRegion.specialty}
            </p>
            {!focusedUnlocked && unlockHintStageName && (
              <p className="mt-1 text-xs font-bold text-rose-700">
                解锁条件：先攻破上一章守关关卡【{unlockHintStageName}】
              </p>
            )}
            {wmAtFocus && wm && (
              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                <Sparkles className="h-3.5 w-3.5" />
                奇遇游商【{wm.name}】正在本城摆摊（剩 {wm.remainingBattles} 战）！
              </div>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center justify-center gap-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-4 py-2.5 text-sm font-bold text-[#3d3227] active:scale-95"
            >
              <ArrowLeft className="h-4 w-4" />
              返回
            </button>
            {wmAtFocus && focusedUnlocked && (
              <button
                type="button"
                onClick={() => handleTravel(true)}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-amber-600 px-3 py-2.5 text-sm font-bold text-white shadow active:scale-95"
              >
                <Store className="h-4 w-4" />
                直奔游商扫货
              </button>
            )}
            <button
              type="button"
              disabled={!focusedUnlocked}
              onClick={() => handleTravel(false)}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold shadow active:scale-95 ${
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
      </footer>
    </div>
  );
}
