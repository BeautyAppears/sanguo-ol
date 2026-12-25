import {
  ALL_STAGES,
  computeActivePartyBonds,
  computeCodexBonus,
  GACHA_SINGLE_COST,
  GACHA_UNLOCK_LEVEL,
  getQuestProgress,
  getRegionDef,
  getUnlockedMentorLetters,
  hasCriticallyInjuredParty,
  isRegionUnlocked,
  SIDE_QUESTS,
} from '@sanguo/core';
import {
  Backpack,
  Compass,
  Gift,
  Home,
  Link2,
  Mail,
  Sparkles,
  Store,
  Swords,
  Trophy,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

interface LandmarkDef {
  id: string;
  title: string;
  sub: string;
  /** 精准锚定在 9:16 竖版古风主城挂画对应建筑上的百分比坐标 */
  xPct: number;
  yPct: number;
  icon: typeof Swords;
  plateCls: string;
  featured?: boolean;
  badge?: string | number;
  badgeTone?: 'rose' | 'amber';
  onClick: () => void;
}

const CANVAS_RATIO = 9 / 16;

/**
 * 竖向一屏零滚动古风三国主城挂画首页：
 * - 完整展示 9:16 竖版手绘主城全景，一屏直览全部 8 栋古风建筑地标，无需左右或上下滚动；
 * - 所有朱漆鎏金牌匾精准锚定对应真实建筑（北城门=九州舆图、七层宝塔=过关斩将、荷塘水榭=名将羁绊、
 *   灯笼驿楼=飞鸽江湖、二层客栈=江湖驿馆、红灯牌坊=自由集市、战鼓校场=点将出征、木构货栈=随身行囊）；
 * - 画面纯粹干净，无底部遮挡栏，点哪栋建筑直接进入对应殿堂。
 */
export function TownHomeScene() {
  const { gameState, setTownTab, openSubPage } = useGameStore();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [bgFallback, setBgFallback] = useState(false);
  const [canvasBox, setCanvasBox] = useState<{ w: number; h: number }>({ w: 390, h: 693 });

  // 按 contain 精确计算 9:16 画布像素尺寸，保证任意手机/桌面屏幕 100% 一屏完整无滚动、地标零漂移
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const update = () => {
      const vw = el.clientWidth;
      const vh = el.clientHeight;
      if (vw <= 0 || vh <= 0) return;

      let w = vw;
      let h = Math.round(vw / CANVAS_RATIO);
      if (h > vh) {
        h = vh;
        w = Math.round(vh * CANVAS_RATIO);
      }
      setCanvasBox({ w, h });
    };

    update();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    ro?.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
    };
  }, []);

  if (!gameState) return null;

  const currentRegionId = gameState.currentRegionId ?? 'heifeng';
  const currentRegion = getRegionDef(currentRegionId);

  const partyUnits = gameState.partyIds
    .map((id) => gameState.roster.find((u) => u.uid === id))
    .filter((u): u is (typeof gameState.roster)[number] => Boolean(u));

  const partyInjured = hasCriticallyInjuredParty(gameState);
  const { bonds: activeBonds } = computeActivePartyBonds(partyUnits);
  const codex = computeCodexBonus(gameState.unlockedCodexIds);
  const readyQuestCount = SIDE_QUESTS.filter(
    (q) => isRegionUnlocked(gameState, q.regionId) && getQuestProgress(gameState, q).ready,
  ).length;
  const unclaimedLetters = getUnlockedMentorLetters(gameState).filter(
    (l) => !gameState.claimedLetterIds.includes(l.id),
  ).length;
  const encounterReadyCount =
    (gameState.pendingEncounterId ? 1 : 0) + (gameState.encounterCharges ?? 0);
  const mentorBadge =
    unclaimedLetters > 0
      ? unclaimedLetters
      : encounterReadyCount > 0
        ? '奇遇'
        : undefined;
  const hasScamAlert =
    !gameState.flags.scamMerchantExposed &&
    gameState.marketListings.some((l) => l.isScamEasterEgg && !l.exposed && !l.sold);
  const bagKindCount = Object.values(gameState.inventory).filter((qty) => qty > 0).length;
  const hasWanderingMerchant = Boolean(gameState.wanderingMerchant);
  const towerBest = gameState.tower?.highestFloor ?? 0;
  // 新手前 3 关在主城提供轻量脉动指引：重伤指驿馆，否则指点将出征
  const isNoviceStage = gameState.clearedStageIds.length < 3;
  const guideTavern = partyInjured;
  const guideStages = isNoviceStage && !partyInjured;

  // 八大建筑古风地标精准锚定在 9:16 竖版城池画卷的每一栋真实建筑上
  const landmarks: LandmarkDef[] = [
    {
      id: 'worldMap',
      title: '九州舆图',
      sub: `第${currentRegion.order}章`,
      xPct: 24,
      yPct: 21,
      icon: Compass,
      plateCls: 'border-[#93c5fd]/85 bg-[#162b4a]/90 text-[#eff6ff]',
      badge: hasWanderingMerchant ? '游商' : undefined,
      badgeTone: 'amber',
      onClick: () => openSubPage('worldMap'),
    },
    {
      id: 'tower',
      title: '过关斩将',
      sub: towerBest > 0 ? `最高${towerBest}层` : '试炼古塔',
      xPct: 79,
      yPct: 21,
      icon: Trophy,
      plateCls: 'border-[#fcd34d]/90 bg-gradient-to-b from-[#543a15]/92 to-[#30200b]/94 text-[#fef3c7]',
      onClick: () => openSubPage('tower'),
    },
    {
      id: 'bonds',
      title: '名将羁绊',
      sub: `${activeBonds.length}条·谱${codex.unlockedCount}/${codex.totalCount}`,
      xPct: 21,
      yPct: 39,
      icon: Link2,
      plateCls: 'border-[#e9d5ff]/85 bg-gradient-to-b from-[#4c245c]/90 to-[#2d1338]/92 text-[#faf5ff]',
      onClick: () => openSubPage('bonds'),
    },
    {
      id: 'mentor',
      title: '飞鸽江湖',
      sub: encounterReadyCount > 0 ? '奇遇可游历' : '传书补给',
      xPct: 81,
      yPct: 41,
      icon: Mail,
      plateCls: 'border-[#e5c176]/85 bg-[#1b2738]/90 text-[#f8fafc]',
      badge: mentorBadge,
      badgeTone: unclaimedLetters > 0 ? 'rose' : 'amber',
      onClick: () => setTownTab('mentor'),
    },
    {
      id: 'tavern',
      title: '江湖驿馆',
      sub: partyInjured ? '点击一键休整' : `${gameState.roster.length}位名将`,
      xPct: 24,
      yPct: 59,
      icon: Home,
      plateCls: guideTavern
        ? 'border-rose-300 bg-gradient-to-b from-[#8c231c]/95 to-[#5e1511]/95 text-white ring-4 ring-rose-400/50'
        : 'border-[#fde68a]/90 bg-gradient-to-b from-[#1e523d]/92 to-[#123627]/94 text-[#f0fdf4]',
      featured: true,
      badge: partyInjured ? '先休整' : undefined,
      badgeTone: 'rose',
      onClick: () => setTownTab('tavern'),
    },
    {
      id: 'market',
      title: '自由集市',
      sub: '淘货打假',
      xPct: 73,
      yPct: 61,
      icon: Store,
      plateCls: 'border-[#f4d58d]/90 bg-gradient-to-b from-[#6e2d1d]/92 to-[#45190e]/94 text-[#fff7ed]',
      badge: hasScamAlert ? '!' : undefined,
      badgeTone: 'rose',
      onClick: () => setTownTab('market'),
    },
    {
      id: 'stages',
      title: '点将出征',
      sub: guideStages ? '由此继续主线' : `${gameState.clearedStageIds.length}/${ALL_STAGES.length}关`,
      xPct: 28,
      yPct: 84,
      icon: Swords,
      plateCls: guideStages
        ? 'border-[#fde047] bg-gradient-to-b from-[#b8332a]/96 to-[#7d1912]/96 text-[#fff8e7] ring-4 ring-[#fde047]/55'
        : 'border-[#fde047] bg-gradient-to-b from-[#9e261e]/95 to-[#6b1510]/95 text-[#fff8e7]',
      featured: true,
      badge: readyQuestCount > 0 ? readyQuestCount : guideStages ? '主线' : undefined,
      badgeTone: readyQuestCount > 0 ? 'rose' : 'amber',
      onClick: () => setTownTab('stages'),
    },
    {
      id: 'bag',
      title: '随身行囊',
      sub: `${bagKindCount}种行装`,
      xPct: 78,
      yPct: 79,
      icon: Backpack,
      plateCls: 'border-[#d6a95e]/85 bg-[#382719]/92 text-[#fefce8]',
      onClick: () => setTownTab('bag'),
    },
  ];

  const imgSrc = bgFallback ? '/assets/cg/cg_prologue_dawn.webp' : '/assets/town_home.webp';

  const heroLevel = gameState.roster.find((u) => u.isHero)?.level ?? 1;
  const gachaUnlocked = heroLevel >= GACHA_UNLOCK_LEVEL;

  return (
    <div
      ref={containerRef}
      className="relative flex flex-1 min-h-0 w-full items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,_#2c241b_0%,_#151922_70%,_#0d111a_100%)] text-[#fdf6e3] safe-bottom"
    >
      {/* 严格 9:16 一屏无滚动古风主城立轴画卷（移除高开销双图 blur 滤镜，确保切回主城零帧延迟） */}
      <div
        style={{ width: `${canvasBox.w}px`, height: `${canvasBox.h}px` }}
        className="relative shrink-0 select-none overflow-hidden bg-[#1e1b18] shadow-[0_0_50px_rgba(0,0,0,0.7)] sm:border-x sm:border-[#c68b2c]/40"
      >
        <img
          src={imgSrc}
          alt="三国古风主城竖版全景"
          loading="eager"
          decoding="sync"
          fetchPriority="high"
          onError={() => setBgFallback(true)}
          draggable={false}
          className="pointer-events-none block h-full w-full object-cover"
        />

        {/* 顶部云霞留白处的当前章回轻卷轴 + Lv.5 解锁后右侧【天命抽奖】悬浮活动标 */}
        <div
          className={`pointer-events-none absolute inset-x-2 top-2 z-20 flex items-center gap-2 ${
            gachaUnlocked ? 'justify-between' : 'justify-center'
          }`}
        >
          <button
            type="button"
            onClick={() => openSubPage('worldMap')}
            className="pointer-events-auto inline-flex min-w-0 items-center gap-1 rounded-full border border-[#f4d58d]/65 bg-[#141a26]/82 px-2.5 py-1 text-[11px] font-bold text-[#fde68a] shadow-lg backdrop-blur-md active:scale-95"
          >
            <Sparkles className="h-3 w-3 shrink-0 text-[#f59e0b]" />
            <span className="truncate">{currentRegion.subtitle}</span>
          </button>

          {gachaUnlocked && (
            <button
              type="button"
              onClick={() => openSubPage('gacha')}
              className="pointer-events-auto relative inline-flex shrink-0 items-center gap-1 rounded-full border-2 border-[#fde047] bg-gradient-to-r from-[#8c231c] to-[#b8332a] px-2.5 py-1 text-[11px] font-extrabold text-[#fff8e7] shadow-lg active:scale-95"
            >
              <Gift className="h-3.5 w-3.5 text-[#fde047]" />
              <span>天命抽奖</span>
              {(gameState.yuanbao ?? 0) >= GACHA_SINGLE_COST && (
                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border border-white bg-amber-400" />
              )}
            </button>
          )}
        </div>

        {/* 八大古风建筑地标木牌（一屏全览、随点随进） */}
        {landmarks.map((lm) => {
          const Icon = lm.icon;
          return (
            <button
              key={lm.id}
              type="button"
              onClick={lm.onClick}
              style={{ left: `${lm.xPct}%`, top: `${lm.yPct}%` }}
              className="group absolute z-10 -translate-x-1/2 -translate-y-1/2 focus:outline-none active:scale-95"
            >
              <div className="relative flex flex-col items-center">
                <div
                  className={`relative flex items-center gap-1.5 whitespace-nowrap rounded-xl border-2 px-2 py-1 shadow-[0_6px_16px_rgba(0,0,0,0.6)] backdrop-blur-sm transition duration-200 group-hover:-translate-y-0.5 group-hover:scale-105 sm:px-2.5 sm:py-1.5 ${lm.plateCls} ${
                    lm.featured ? 'ring-2 ring-[#fde047]/35' : ''
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 text-[#fde68a]" />
                  <div className="text-left leading-none">
                    <div className="font-title text-xs tracking-wide text-[#fffaf0] sm:text-[13px]">
                      {lm.title}
                    </div>
                    <div className="mt-0.5 text-[9px] font-semibold text-white/80 tabular-nums sm:text-[10px]">
                      {lm.sub}
                    </div>
                  </div>

                  {lm.badge !== undefined && (
                    <span
                      className={`absolute -right-2 -top-2 rounded-full border border-white/40 px-1.5 py-0.5 text-[9px] font-extrabold leading-none shadow-md ${
                        lm.badgeTone === 'amber'
                          ? 'animate-bounce bg-amber-400 text-slate-950'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {lm.badge}
                    </span>
                  )}
                </div>

                {/* 檐下鎏金脉动锚点 */}
                <span className="mt-0.5 h-2 w-0.5 bg-gradient-to-b from-[#fde68a] to-transparent" />
                <span className="relative flex h-2 w-2 items-center justify-center">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#fde047]/75 [animation-duration:2.4s]" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full border border-white bg-[#f59e0b]" />
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
