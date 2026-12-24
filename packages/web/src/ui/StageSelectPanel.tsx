import {
  ALL_STAGES,
  getQuestProgress,
  getRegionDef,
  getSideQuestsByRegion,
  getStagesByRegion,
  isStageUnlocked,
  ITEMS,
  UNIT_TEMPLATES,
} from '@sanguo/core';
import {
  CheckCircle2,
  Compass,
  Flame,
  Gift,
  Lock,
  MapPin,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Store,
  Swords,
  Trophy,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';
import { RegionShopSection } from './RegionShopSection.js';
import { TowerModal } from './TowerModal.js';
import { WorldMapModal } from './WorldMapModal.js';

type RegionSubTab = 'main' | 'quests' | 'shop';

export function StageSelectPanel() {
  const { gameState, startStageBattle, doClaimSideQuest, doSwitchRegion } = useGameStore();
  const [subTab, setSubTab] = useState<RegionSubTab>('main');
  const [showWorldMap, setShowWorldMap] = useState(false);
  const [showTower, setShowTower] = useState(false);

  const activeRegionId = gameState?.currentRegionId ?? 'heifeng';
  const regionStages = getStagesByRegion(activeRegionId);
  const regionQuests = getSideQuestsByRegion(activeRegionId);

  const [selectedStageId, setSelectedStageId] = useState<string>(
    regionStages[0]?.id ?? ALL_STAGES[0].id,
  );

  // 切换城池时自动选中当前最优先的推进关卡
  useEffect(() => {
    if (!gameState) return;
    const stages = getStagesByRegion(activeRegionId);
    const nextTarget = stages.find(
      (s) => isStageUnlocked(gameState, s.id) && !gameState.clearedStageIds.includes(s.id),
    );
    setSelectedStageId(nextTarget?.id ?? stages[stages.length - 1]?.id ?? ALL_STAGES[0].id);
  }, [activeRegionId, gameState?.clearedStageIds.length]);

  if (!gameState) return null;

  const currentRegion = getRegionDef(activeRegionId);
  const selectedStage =
    regionStages.find((s) => s.id === selectedStageId) ?? regionStages[0] ?? ALL_STAGES[0];
  const selectedUnlocked = isStageUnlocked(gameState, selectedStage.id);
  const selectedEnemies = Array.from(new Set(selectedStage.enemies.map((e) => e.templateId))).map(
    (id) => UNIT_TEMPLATES[id],
  );

  const readyQuestsInRegion = regionQuests.filter(
    (q) => getQuestProgress(gameState, q).ready,
  ).length;

  const wm = gameState.wanderingMerchant;
  const wmHere = Boolean(wm && wm.regionId === activeRegionId);
  const wmElsewhere = Boolean(wm && wm.regionId !== activeRegionId);

  return (
    <div className="space-y-3">
      {/* 1. 当前城池横幅（微缩古风手绘舆图背景）+ 一键展开全屏【三国世界大地图】 */}
      <section className="relative overflow-hidden rounded-2xl border-2 border-[#c68b2c]/70 bg-[#1a2232] text-[#f8f4ec] shadow-md">
        <img
          src="/assets/world_map.webp"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="relative bg-gradient-to-r from-[#141923]/92 via-[#141923]/78 to-[#141923]/88 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <MapPin className="h-4 w-4 shrink-0 text-[#f4d58d]" />
                <h2 className="font-title text-lg text-[#fdf6e3]">{currentRegion.name}</h2>
                <span className="rounded bg-[#c68b2c]/30 px-1.5 py-0.5 text-xs font-bold text-[#fde047] tabular-nums">
                  {currentRegion.levelRange}
                </span>
                <span className="text-xs text-[#cbd5e1] tabular-nums">
                  总进度 {gameState.clearedStageIds.length}/{ALL_STAGES.length}
                </span>
              </div>
              <p className="mt-1 truncate text-xs text-[#d6dce8]">
                {currentRegion.subtitle} · 特产：{currentRegion.specialty}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTower(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-amber-400/70 bg-[#273147] px-2.5 py-2 text-xs font-extrabold text-[#fde047] shadow active:scale-95 tabular-nums"
              >
                <Trophy className="h-3.5 w-3.5" />
                爬塔{gameState.tower?.highestFloor ? `·${gameState.tower.highestFloor}层` : ''}
              </button>
              <button
                type="button"
                onClick={() => setShowWorldMap(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-[#fde047]/70 bg-[#b8332a] px-3 py-2 text-xs font-extrabold text-white shadow-md active:scale-95"
              >
                <Compass className="h-4 w-4 text-[#fde047]" />
                世界地图
              </button>
            </div>
          </div>

          {/* 随机云游奇遇商人实时提醒条 */}
          {wmHere && wm && (
            <button
              type="button"
              onClick={() => setSubTab('shop')}
              className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/80 bg-amber-500/20 px-3 py-1.5 text-left text-xs font-bold text-amber-200 active:scale-[0.99]"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                奇遇！【{wm.name}】正于本城特惠摆摊（余 {wm.remainingBattles} 战）
              </span>
              <span className="shrink-0 rounded bg-amber-400 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                立即扫货
              </span>
            </button>
          )}

          {wmElsewhere && wm && (
            <button
              type="button"
              onClick={() => {
                doSwitchRegion(wm.regionId);
                setSubTab('shop');
              }}
              className="mt-2.5 flex w-full items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-amber-950/50 px-3 py-1.5 text-left text-xs font-bold text-amber-200 active:scale-[0.99]"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                江湖传闻：云游奇商【{wm.name}】现身【{getRegionDef(wm.regionId).name}】！
              </span>
              <span className="shrink-0 rounded bg-amber-500/90 px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
                直飞扫货
              </span>
            </button>
          )}
        </div>
      </section>

      {/* 2. 当前城池三标签：【主线征讨 | 城池支线 | 城池商铺】 */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setSubTab('main')}
          className={`flex items-center justify-center gap-1 rounded-xl border-2 py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'main'
              ? 'border-[#b8332a] bg-[#b8332a] text-white shadow-sm'
              : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
          }`}
        >
          <Swords className="h-4 w-4" />
          主线 ({regionStages.length})
        </button>

        <button
          type="button"
          onClick={() => setSubTab('quests')}
          className={`relative flex items-center justify-center gap-1 rounded-xl border-2 py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'quests'
              ? 'border-[#2a6f4e] bg-[#2a6f4e] text-white shadow-sm'
              : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
          }`}
        >
          <ScrollText className="h-4 w-4" />
          支线 ({regionQuests.length})
          {readyQuestsInRegion > 0 && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
              {readyQuestsInRegion}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('shop')}
          className={`relative flex items-center justify-center gap-1 rounded-xl border-2 py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'shop'
              ? 'border-[#c68b2c] bg-[#c68b2c] text-slate-950 shadow-sm'
              : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
          }`}
        >
          <Store className="h-4 w-4" />
          城池商铺
          {wmHere && (
            <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
              游商
            </span>
          )}
        </button>
      </div>

      {/* 3A. 主线征讨 */}
      {subTab === 'main' && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {regionStages.map((stage) => {
              const unlocked = isStageUnlocked(gameState, stage.id);
              const cleared = gameState.clearedStageIds.includes(stage.id);
              const isSelected = selectedStage.id === stage.id;
              const previewEnemies = Array.from(
                new Set(stage.enemies.map((e) => e.templateId)),
              ).slice(0, 2);

              return (
                <div
                  key={stage.id}
                  onClick={() => setSelectedStageId(stage.id)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition ${
                    isSelected
                      ? 'border-[#b8332a] bg-[#fffaf0] shadow-sm'
                      : stage.isBossStage
                        ? 'border-[#d89c8e] bg-[#fdf3eb]'
                        : 'border-[#d8c8a8] bg-[#fcf8ee]'
                  } ${!unlocked ? 'opacity-65' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          stage.isBossStage
                            ? 'bg-[#b8332a] text-white'
                            : 'bg-[#2b221c] text-[#f4d58d]'
                        }`}
                      >
                        {stage.isBossStage ? 'BOSS' : `${stage.chapter}-${stage.order}`}
                      </span>
                      <span className="truncate text-sm font-bold text-[#1e1915]">
                        {stage.name}
                      </span>
                      {cleared && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2a6f4e]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] font-semibold text-[#6e5c4a] tabular-nums">
                      <span>Lv.{stage.recommendedLevel}</span>
                      <span>·</span>
                      <span className="truncate">{stage.subtitle}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="flex -space-x-2">
                      {previewEnemies.map((tplId) => (
                        <div
                          key={tplId}
                          className="rounded-full border border-[#d8c8a8] bg-white p-0.5"
                        >
                          <ChibiAvatar appearance={UNIT_TEMPLATES[tplId].appearance} size={24} />
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={!unlocked}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedStageId(stage.id);
                        startStageBattle(stage.id);
                      }}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold active:scale-95 ${
                        unlocked
                          ? stage.isBossStage
                            ? 'bg-[#b8332a] text-white'
                            : 'bg-[#2a6f4e] text-white'
                          : 'cursor-not-allowed bg-[#c8beae] text-[#6d6256]'
                      }`}
                    >
                      {unlocked ? <Swords className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {unlocked ? '出征' : '锁定'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <section
            className={`rounded-2xl border-2 p-3.5 shadow-sm ${
              selectedStage.isBossStage
                ? 'border-[#b8332a]/70 bg-gradient-to-br from-[#fff9f4] to-[#f8eadc]'
                : 'border-[#d8c8a8] bg-[#fcf8ee]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {selectedStage.isBossStage && (
                  <Flame className="h-4 w-4 shrink-0 text-[#b8332a]" />
                )}
                <h3 className="font-title text-base text-[#1e1915]">
                  {currentRegion.name} · {selectedStage.name}
                </h3>
              </div>
              <span className="text-xs font-bold text-[#7a542e] tabular-nums">
                赏银 {selectedStage.rewardGold} · 经验 {selectedStage.rewardExp}
              </span>
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-[#382f27] sm:text-sm">
              {selectedStage.description}
            </p>

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {selectedEnemies.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center gap-1 rounded-lg border border-[#dfd0b3] bg-white px-2 py-1"
                >
                  <ChibiAvatar appearance={tpl.appearance} size={26} />
                  <FactionBadge faction={tpl.faction} />
                  <span className="text-xs font-bold text-[#1e1915]">{tpl.name}</span>
                  {tpl.capturable && (
                    <span className="rounded bg-amber-100 px-1 py-0.5 text-[10px] font-bold text-amber-800">
                      可招降
                    </span>
                  )}
                </div>
              ))}
            </div>

            {selectedStage.dropItems && selectedStage.dropItems.length > 0 && (
              <div className="mt-2 text-xs text-[#5c4f41]">
                <strong>可能掉落：</strong>
                {selectedStage.dropItems
                  .map((d) => `${ITEMS[d.itemId]?.name ?? d.itemId}`)
                  .join('、')}
              </div>
            )}

            {selectedStage.tacticalHint && (
              <div className="mt-2.5 flex items-start gap-1.5 rounded-xl border border-[#e3c999] bg-[#fdf4df] px-2.5 py-2 text-xs leading-relaxed text-[#5c3d15]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#b8332a]" />
                <span>{selectedStage.tacticalHint}</span>
              </div>
            )}

            <button
              type="button"
              disabled={!selectedUnlocked}
              onClick={() => startStageBattle(selectedStage.id)}
              className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold shadow active:scale-[0.98] ${
                selectedUnlocked
                  ? selectedStage.isBossStage
                    ? 'bg-[#b8332a] text-white'
                    : 'bg-[#2a6f4e] text-white'
                  : 'cursor-not-allowed bg-[#c8beae] text-[#6d6256]'
              }`}
            >
              {selectedUnlocked ? <Swords className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {selectedUnlocked ? `立即出征【${selectedStage.name}】` : '请先通关前置关卡'}
            </button>
          </section>
        </>
      )}

      {/* 3B. 城池专属支线 / 悬赏告示 */}
      {subTab === 'quests' && (
        <div className="space-y-2.5">
          {regionQuests.map((quest) => {
            const prog = getQuestProgress(gameState, quest);
            const pct = Math.round((prog.current / Math.max(1, prog.target)) * 100);

            return (
              <div
                key={quest.id}
                className={`rounded-xl border-2 p-3 shadow-sm ${
                  prog.claimed
                    ? 'border-emerald-300/70 bg-emerald-50/50 opacity-75'
                    : prog.ready
                      ? 'border-[#b8332a] bg-[#fff9f2]'
                      : 'border-[#d8c8a8] bg-[#fcf8ee]'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#2b221c] px-1.5 py-0.5 text-[10px] font-bold text-[#f4d58d]">
                        委托：{quest.giver}
                      </span>
                      <h3 className="text-sm font-bold text-[#1e1915]">{quest.title}</h3>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#4a3e33]">
                      {quest.description}
                    </p>
                  </div>

                  {prog.claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      已完成
                    </span>
                  ) : prog.ready ? (
                    <button
                      type="button"
                      onClick={() => doClaimSideQuest(quest.id)}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#b8332a] px-3.5 py-2 text-xs font-bold text-white shadow active:scale-95"
                    >
                      <Gift className="h-3.5 w-3.5" />
                      领取悬赏！
                    </button>
                  ) : (
                    <span className="rounded-lg bg-[#efe3c8] px-2.5 py-1 text-xs font-bold text-[#6e3b12] tabular-nums">
                      进度 {prog.current}/{prog.target}
                    </span>
                  )}
                </div>

                <div className="mt-2.5">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#e6dac2]">
                    <div
                      className={`h-full transition-all ${
                        prog.ready || prog.claimed ? 'bg-[#2a6f4e]' : 'bg-[#c68b2c]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#5c3d15]">
                    <span>悬赏：</span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 text-amber-900 tabular-nums">
                      {quest.rewardGold} 铜钱
                    </span>
                    {quest.rewardItems.map((it) => (
                      <span
                        key={it.itemId}
                        className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[#4a351e] tabular-nums"
                      >
                        {ITEMS[it.itemId]?.name ?? it.itemId} ×{it.quantity}
                      </span>
                    ))}
                    {quest.rewardTitle && (
                      <span className="rounded bg-purple-100 px-1.5 py-0.5 text-purple-900">
                        称号【{quest.rewardTitle}】
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3C. 城池常驻商铺 + 随机云游商人奇遇扫货 */}
      {subTab === 'shop' && <RegionShopSection />}

      {/* 全屏古风手绘《三国九州世界大地图》浮窗 */}
      <WorldMapModal
        open={showWorldMap}
        onClose={() => setShowWorldMap(false)}
        onOpenShopAfterTravel={() => setSubTab('shop')}
      />

      {/* 「过关斩将 · 爬塔试炼」独立浮窗 */}
      <TowerModal open={showTower} onClose={() => setShowTower(false)} />
    </div>
  );
}
