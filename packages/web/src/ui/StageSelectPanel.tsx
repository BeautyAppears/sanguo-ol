import {
  ALL_STAGES,
  computeUnitStatsInGame,
  getQuestProgress,
  getRegionDef,
  getSideQuestsByRegion,
  getStagesByRegion,
  hasCriticallyInjuredParty,
  isRegionUnlocked,
  isStageUnlocked,
  ITEMS,
  REGIONS,
  UNIT_TEMPLATES,
  type GameState,
  type StageDef,
} from '@sanguo/core';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Flame,
  Gift,
  HeartPulse,
  Lock,
  ScrollText,
  ShieldAlert,
  Sparkles,
  Store,
  Swords,
  Trophy,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';
import { RegionShopSection } from './RegionShopSection.js';

type RegionSubTab = 'main' | 'quests' | 'shop';

/** 计算当前城池最应该优先推进的主线关卡（已解锁且未通关的第一关，全通则取本城压轴关） */
function pickLatestStageId(state: GameState, stages: StageDef[]): string {
  const nextTarget = stages.find(
    (s) => isStageUnlocked(state, s.id) && !state.clearedStageIds.includes(s.id),
  );
  return nextTarget?.id ?? stages[stages.length - 1]?.id ?? ALL_STAGES[0].id;
}

export function StageSelectPanel() {
  const {
    gameState,
    startStageBattle,
    doClaimSideQuest,
    doSwitchRegion,
    doRestAtTavern,
    openSubPage,
  } = useGameStore();
  const [subTab, setSubTab] = useState<RegionSubTab>('main');

  const activeRegionId = gameState?.currentRegionId ?? 'heifeng';
  const regionStages = useMemo(() => getStagesByRegion(activeRegionId), [activeRegionId]);
  const regionQuests = useMemo(() => getSideQuestsByRegion(activeRegionId), [activeRegionId]);

  const latestStageId = useMemo(
    () => (gameState ? pickLatestStageId(gameState, regionStages) : ALL_STAGES[0].id),
    [gameState, regionStages],
  );

  // 同步初始化为当前城池最新推进关卡（彻底告别首帧停在第一关）
  const [selectedStageId, setSelectedStageId] = useState<string>(latestStageId);
  const [noticeIdx, setNoticeIdx] = useState(0);

  useEffect(() => {
    setSelectedStageId(latestStageId);
  }, [latestStageId]);

  const currentRegion = getRegionDef(activeRegionId);
  const currentRegionCleared = Boolean(
    gameState && regionStages.every((s) => gameState.clearedStageIds.includes(s.id)),
  );
  const nextRegion = gameState
    ? REGIONS.find(
        (r) => r.order === currentRegion.order + 1 && isRegionUnlocked(gameState, r.id),
      )
    : undefined;
  const partyInjured = Boolean(gameState && hasCriticallyInjuredParty(gameState));
  const partyNeedsRest = Boolean(
    gameState &&
      !partyInjured &&
      gameState.partyIds.some((uid) => {
        const u = gameState.roster.find((r) => r.uid === uid);
        if (!u) return false;
        const st = computeUnitStatsInGame(gameState, u);
        return u.hp < st.maxHp * 0.85 || u.mp < st.maxMp * 0.7;
      }),
  );
  const wm = gameState?.wanderingMerchant;
  const wmHere = Boolean(wm && wm.regionId === activeRegionId);
  const wmElsewhere = Boolean(wm && wm.regionId !== activeRegionId);

  // 将所有顶部提醒收拢进同一条短文案通知队列（8~10字零省略号，多条自动轮播）
  const noticeItems = useMemo(() => {
    const list: Array<{
      id: string;
      tone: 'rose' | 'emerald' | 'amber';
      icon: 'heart' | 'arrow' | 'spark';
      text: string;
      btnLabel: string;
      onClick: () => void;
    }> = [];
    if (partyInjured) {
      list.push({
        id: 'injured',
        tone: 'rose',
        icon: 'heart',
        text: '全队重伤(1血)',
        btnLabel: '一键休整',
        onClick: () => doRestAtTavern(),
      });
    } else if (partyNeedsRest) {
      list.push({
        id: 'needs_rest',
        tone: 'emerald',
        icon: 'heart',
        text: '队伍血气有损',
        btnLabel: '休整',
        onClick: () => doRestAtTavern(),
      });
    }
    if (currentRegionCleared && nextRegion) {
      list.push({
        id: 'next_region',
        tone: 'emerald',
        icon: 'arrow',
        text: `已开放·${nextRegion.name}`,
        btnLabel: '前往新章',
        onClick: () => doSwitchRegion(nextRegion.id),
      });
    }
    if (wmHere && wm) {
      list.push({
        id: 'wm_here',
        tone: 'amber',
        icon: 'spark',
        text: `云游奇商在本城(余${wm.remainingBattles}战)`,
        btnLabel: '去扫货',
        onClick: () => setSubTab('shop'),
      });
    } else if (wmElsewhere && wm) {
      list.push({
        id: 'wm_other',
        tone: 'amber',
        icon: 'spark',
        text: `奇商现身·${getRegionDef(wm.regionId).name}`,
        btnLabel: '直飞扫货',
        onClick: () => {
          doSwitchRegion(wm.regionId);
          setSubTab('shop');
        },
      });
    }
    return list;
  }, [
    partyInjured,
    partyNeedsRest,
    currentRegionCleared,
    nextRegion,
    wmHere,
    wmElsewhere,
    wm,
    doRestAtTavern,
    doSwitchRegion,
  ]);

  // 多条通知时每 3.5 秒自动轮播（重伤态锁定首条防止漏看）
  useEffect(() => {
    setNoticeIdx(0);
    if (noticeItems.length <= 1 || partyInjured) return;
    const timer = window.setInterval(() => {
      setNoticeIdx((i) => (i + 1) % noticeItems.length);
    }, 3500);
    return () => window.clearInterval(timer);
  }, [noticeItems.length, partyInjured]);

  if (!gameState) return null;

  const selectedStage =
    regionStages.find((s) => s.id === selectedStageId) ?? regionStages[0] ?? ALL_STAGES[0];
  const selectedUnlocked = isStageUnlocked(gameState, selectedStage.id);
  const selectedEnemies = Array.from(new Set(selectedStage.enemies.map((e) => e.templateId))).map(
    (id) => UNIT_TEMPLATES[id],
  );

  // 关卡列表按【最新待推进主线置顶 → 其余已解锁倒序 → 后续未解锁正序】排列，第一眼就是最近主线
  const orderedStages = [...regionStages].sort((a, b) => {
    if (a.id === latestStageId) return -1;
    if (b.id === latestStageId) return 1;
    const aUnlocked = isStageUnlocked(gameState, a.id);
    const bUnlocked = isStageUnlocked(gameState, b.id);
    if (aUnlocked !== bUnlocked) return aUnlocked ? -1 : 1;
    return aUnlocked ? b.order - a.order : a.order - b.order;
  });

  const readyQuestsInRegion = regionQuests.filter(
    (q) => getQuestProgress(gameState, q).ready,
  ).length;
  const activeNotice = noticeItems[noticeIdx % Math.max(1, noticeItems.length)] ?? null;

  return (
    <div className="space-y-2.5">
      {/* 1. 干净通栏章回卡：去掉左上角被挤压截断的地理位置，全宽完整呈现章回名 + 单条轮播公告 */}
      <section className="relative overflow-hidden rounded-2xl border-2 border-[#c68b2c]/70 bg-[#1a2232] text-[#f8f4ec] shadow-md">
        <img
          src="/assets/world_map.webp"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-30"
        />
        <div className="relative bg-gradient-to-r from-[#141923]/92 via-[#141923]/82 to-[#141923]/88 px-3 py-2.5">
          {/* 第一行：通栏完整展示章回标题（绝不被按钮挤压出省略号） */}
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-title text-sm text-[#fdf6e3] sm:text-base">
              {currentRegion.subtitle}
            </h2>
            <span className="shrink-0 whitespace-nowrap rounded bg-[#c68b2c]/30 px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#fde047] tabular-nums">
              {currentRegion.levelRange}
            </span>
          </div>

          {/* 第二行：破关进度 + 紧凑换城/爬塔快捷按钮 */}
          <div className="mt-1.5 flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#cbd5e1] tabular-nums">
              已破 {gameState.clearedStageIds.length}/{ALL_STAGES.length} 关
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => openSubPage('tower')}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-amber-400/60 bg-[#273147] px-2 py-1 text-[11px] font-extrabold text-[#fde047] active:scale-95 tabular-nums"
              >
                <Trophy className="h-3 w-3 shrink-0" />
                爬塔{gameState.tower?.highestFloor ? `·${gameState.tower.highestFloor}` : ''}
              </button>
              <button
                type="button"
                onClick={() => openSubPage('worldMap')}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-[#fde047]/60 bg-[#b8332a] px-2 py-1 text-[11px] font-extrabold text-white active:scale-95"
              >
                <Compass className="h-3 w-3 shrink-0 text-[#fde047]" />
                换城
              </button>
            </div>
          </div>

          {/* 单行精简通知轮播条（每条 8~10 字零省略号，多条自动平滑轮播） */}
          {activeNotice && (
            <div className="mt-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={activeNotice.onClick}
                className={`flex min-w-0 flex-1 items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold transition active:scale-[0.99] ${
                  activeNotice.tone === 'rose'
                    ? 'border-rose-400/80 bg-rose-900/80 text-rose-50'
                    : activeNotice.tone === 'amber'
                      ? 'border-amber-400/75 bg-amber-500/20 text-amber-100'
                      : 'border-emerald-400/65 bg-emerald-950/75 text-emerald-100'
                }`}
              >
                <span className="flex items-center gap-1.5 whitespace-nowrap">
                  {activeNotice.icon === 'heart' ? (
                    <HeartPulse
                      className={`h-3.5 w-3.5 shrink-0 ${
                        activeNotice.tone === 'rose' ? 'animate-pulse text-rose-300' : 'text-emerald-300'
                      }`}
                    />
                  ) : activeNotice.icon === 'spark' ? (
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
                  )}
                  <span>{activeNotice.text}</span>
                </span>
                <span
                  className={`shrink-0 rounded-lg px-2 py-0.5 text-[11px] font-extrabold ${
                    activeNotice.tone === 'rose'
                      ? 'bg-white text-rose-800'
                      : activeNotice.tone === 'amber'
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-400 text-slate-950'
                  }`}
                >
                  {activeNotice.btnLabel}
                </span>
              </button>

              {noticeItems.length > 1 && (
                <div className="flex shrink-0 flex-col gap-1">
                  {noticeItems.map((it, i) => (
                    <button
                      key={it.id}
                      type="button"
                      aria-label={`切换到第${i + 1}条通知`}
                      onClick={() => setNoticeIdx(i)}
                      className={`h-1.5 w-1.5 rounded-full transition ${
                        i === noticeIdx % noticeItems.length ? 'bg-[#fde047]' : 'bg-white/30'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2. 当前城池三标签：【主线 | 支线 | 商铺】 */}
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

      {/* 3A. 主线征讨：当前选中/最新主线详卡置顶，其余关卡按最新倒序排布 */}
      {subTab === 'main' && (
        <>
          {/* 选中关卡（默认即为最新推进主线）核心详情卡：把【开始战斗】提到卡片首行右侧，零滚动一秒开战 */}
          <section
            className={`rounded-2xl border-2 p-3 shadow-sm ${
              selectedStage.isBossStage
                ? 'border-[#b8332a]/70 bg-gradient-to-br from-[#fff9f4] to-[#f8eadc]'
                : 'border-[#c68b2c] bg-[#fffaf0]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                {selectedStage.id === latestStageId && (
                  <span className="shrink-0 rounded bg-[#b8332a] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    主线
                  </span>
                )}
                {selectedStage.isBossStage && (
                  <Flame className="h-3.5 w-3.5 shrink-0 text-[#b8332a]" />
                )}
                <h3 className="font-title min-w-0 truncate text-sm leading-tight text-[#1e1915] sm:text-base">
                  {selectedStage.chapter}-{selectedStage.order} · {selectedStage.name}
                </h3>
              </div>

              <button
                type="button"
                disabled={!selectedUnlocked}
                onClick={() => startStageBattle(selectedStage.id)}
                className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold shadow-sm active:scale-95 ${
                  selectedUnlocked
                    ? selectedStage.isBossStage
                      ? 'bg-[#b8332a] text-white'
                      : 'bg-[#2a6f4e] text-white'
                    : 'cursor-not-allowed bg-[#c8beae] text-[#6d6256]'
                }`}
              >
                {selectedUnlocked ? <Swords className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                {selectedUnlocked ? '出征' : '未解锁'}
              </button>
            </div>
            <div className="mt-1 text-xs font-bold text-[#7a542e] tabular-nums">
              建议 Lv.{selectedStage.recommendedLevel} · 赏 {selectedStage.rewardGold}铜 / {selectedStage.rewardExp}经
            </div>

            <p className="mt-1.5 text-xs leading-relaxed text-[#382f27]">
              {selectedStage.description}
            </p>

            <div className="mt-2 grid grid-cols-2 gap-1">
              {selectedEnemies.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex min-w-0 items-center gap-0.5 rounded-md border border-[#dfd0b3] bg-white px-1 py-0.5"
                >
                  <ChibiAvatar appearance={tpl.appearance} size={18} />
                  <FactionBadge faction={tpl.faction} compact />
                  <span className="min-w-0 flex-1 truncate text-[10px] font-bold tracking-tight text-[#1e1915]">
                    {tpl.name}
                  </span>
                  {tpl.capturable && (
                    <span className="shrink-0 rounded bg-amber-100 px-0.5 py-0.5 text-[8px] font-bold leading-none text-amber-800">
                      可降
                    </span>
                  )}
                </div>
              ))}
            </div>

            {selectedStage.dropItems && selectedStage.dropItems.length > 0 && (
              <div className="mt-1.5 text-xs text-[#5c4f41]">
                <strong>可能掉落：</strong>
                {selectedStage.dropItems
                  .map((d) => `${ITEMS[d.itemId]?.name ?? d.itemId}`)
                  .join('、')}
              </div>
            )}

            {selectedStage.tacticalHint && (
              <div className="mt-1.5 flex items-start gap-1.5 rounded-xl border border-[#e3c999] bg-[#fdf4df] px-2.5 py-1.5 text-xs leading-snug text-[#5c3d15]">
                <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#b8332a]" />
                <span>{selectedStage.tacticalHint}</span>
              </div>
            )}
          </section>

          {/* 其余关卡列表（按最新推进置顶 + 已解锁倒序，随时切换或重刷旧关） */}
          <div className="grid gap-2 sm:grid-cols-2">
            {orderedStages.map((stage) => {
              const unlocked = isStageUnlocked(gameState, stage.id);
              const cleared = gameState.clearedStageIds.includes(stage.id);
              const isSelected = selectedStage.id === stage.id;
              const isLatest = stage.id === latestStageId;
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
                  } ${!unlocked ? 'opacity-60' : ''}`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                          isLatest
                            ? 'bg-[#b8332a] text-white'
                            : stage.isBossStage
                              ? 'bg-rose-800 text-white'
                              : 'bg-[#2b221c] text-[#f4d58d]'
                        }`}
                      >
                        {isLatest ? '主线' : stage.isBossStage ? 'BOSS' : `${stage.chapter}-${stage.order}`}
                      </span>
                      <span className="truncate text-sm font-bold text-[#1e1915]">
                        {stage.name}
                      </span>
                      {cleared && (
                        <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#2a6f4e]" />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[11px] font-semibold text-[#6e5c4a] tabular-nums">
                      <span className="shrink-0">Lv.{stage.recommendedLevel}</span>
                      <span className="shrink-0">·</span>
                      <span className="min-w-0 leading-snug">{stage.subtitle}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <div className="hidden -space-x-2 sm:flex">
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
        </>
      )}

      {/* 3B. 城池支线 */}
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

      {/* 3C. 城池商铺 */}
      {subTab === 'shop' && <RegionShopSection />}
    </div>
  );
}
