import {
  calcDismissRewards,
  computeActivePartyBonds,
  computeUnitStatsInGame,
  EQUIP_SLOTS,
  hasCriticallyInjuredParty,
  MAX_PARTY_SIZE,
  MAX_UNIT_STAR,
  SKILLS,
  type Faction,
} from '@sanguo/core';
import {
  GripHorizontal,
  HeartPulse,
  Link2,
  SlidersHorizontal,
  Star,
  UserMinus,
  Users,
} from 'lucide-react';
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import {
  FACTION_STYLE,
  FactionBadge,
  InnateTraitBadge,
  QUALITY_STYLE,
  QualityBadge,
} from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type RosterFilter = 'all' | 'party' | 'bench';
type FactionFilter = 'all' | Faction;

const FACTION_ORDER: Faction[] = ['wei', 'shu', 'wu', 'qun'];

/** 提取出战 4 格站位条专用的无截断短名（如「绿林飞贼·疾风」→「疾风」，「赵云·常山虎将」→「赵云」） */
function formatSlotShortName(name: string): string {
  const idx = name.indexOf('·');
  if (idx < 0) return name;
  const left = name.slice(0, idx);
  const right = name.slice(idx + 1);
  return left.length <= 3 ? left : right;
}

interface DragSlotState {
  fromIdx: number;
  startX: number;
  startY: number;
  curX: number;
  curY: number;
  active: boolean;
  overIdx: number | null;
}

/** 驿馆随从名册：单行顶栏（独立羁绊入口+休整）、双端拖拽换位、魏蜀吴群分阵营筛选与一键培养 */
export function TavernPanel() {
  const {
    gameState,
    doRestAtTavern,
    doToggleParty,
    doSwapPartySlots,
    doDismissFollower,
    openSubPage,
  } = useGameStore();

  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [factionFilter, setFactionFilter] = useState<FactionFilter>('all');
  const [swapOriginIdx, setSwapOriginIdx] = useState<number | null>(null);
  const [dragState, setDragState] = useState<DragSlotState | null>(null);
  const [confirmDismissUid, setConfirmDismissUid] = useState<string | null>(null);
  const slotRefs = useRef<Array<HTMLDivElement | null>>([]);

  if (!gameState) return null;

  const partyInjured = hasCriticallyInjuredParty(gameState);

  const partyUnits = gameState.partyIds
    .map((id) => gameState.roster.find((u) => u.uid === id))
    .filter((u): u is (typeof gameState.roster)[number] => Boolean(u));

  const partyNeedsHeal = gameState.roster.some((u) => {
    const st = computeUnitStatsInGame(gameState, u);
    return u.hp < st.maxHp || u.mp < st.maxMp;
  });

  const { bonds: activeBonds } = computeActivePartyBonds(partyUnits);

  // 统计每个模板在寄存仓中闲置的数量，便于主力卡高亮「可合魄升星」提示
  const benchCountByTemplate = new Map<string, number>();
  for (const u of gameState.roster) {
    if (!u.isHero && !gameState.partyIds.includes(u.uid)) {
      benchCountByTemplate.set(u.templateId, (benchCountByTemplate.get(u.templateId) ?? 0) + 1);
    }
  }

  const sortedRoster = [...gameState.roster].sort((a, b) => {
    const idxA = gameState.partyIds.indexOf(a.uid);
    const idxB = gameState.partyIds.indexOf(b.uid);
    if (idxA >= 0 && idxB >= 0) return idxA - idxB;
    if (idxA >= 0) return -1;
    if (idxB >= 0) return 1;
    return 0;
  });

  // 先按出战/寄存状态过滤，再统计各阵营人数，方便玩家按阵营筛选配共鸣
  const statusScopedRoster = sortedRoster.filter((u) => {
    const inParty = gameState.partyIds.includes(u.uid);
    if (rosterFilter === 'party') return inParty;
    if (rosterFilter === 'bench') return !inParty;
    return true;
  });

  const factionCounts: Record<Faction, number> = { wei: 0, shu: 0, wu: 0, qun: 0 };
  for (const u of statusScopedRoster) {
    if (u.faction in factionCounts) {
      factionCounts[u.faction] += 1;
    }
  }

  const filteredRoster =
    factionFilter === 'all'
      ? statusScopedRoster
      : statusScopedRoster.filter((u) => u.faction === factionFilter);

  const handleSlotTap = (slotIdx: number) => {
    if (slotIdx >= partyUnits.length) return;
    if (swapOriginIdx === null) {
      setSwapOriginIdx(slotIdx);
      return;
    }
    if (swapOriginIdx === slotIdx) {
      setSwapOriginIdx(null);
      return;
    }
    doSwapPartySlots(swapOriginIdx, slotIdx);
    setSwapOriginIdx(null);
  };

  /** 根据指针屏幕坐标命中对应的已出战站位索引 */
  const hitTestPartySlot = (clientX: number, clientY: number): number | null => {
    for (let i = 0; i < partyUnits.length; i += 1) {
      const el = slotRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom
      ) {
        return i;
      }
    }
    return null;
  };

  const handleSlotPointerDown = (slotIdx: number, e: ReactPointerEvent<HTMLDivElement>) => {
    if (slotIdx >= partyUnits.length || partyUnits.length <= 1) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // 忽略部分 WebView 不支持 pointer capture 的情况
    }
    setDragState({
      fromIdx: slotIdx,
      startX: e.clientX,
      startY: e.clientY,
      curX: e.clientX,
      curY: e.clientY,
      active: false,
      overIdx: slotIdx,
    });
  };

  const handleSlotPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const dx = e.clientX - dragState.startX;
    const dy = e.clientY - dragState.startY;
    const movedEnough = dragState.active || Math.hypot(dx, dy) >= 6;
    if (!movedEnough) return;
    const overIdx = hitTestPartySlot(e.clientX, e.clientY);
    setDragState((prev) =>
      prev
        ? {
            ...prev,
            curX: e.clientX,
            curY: e.clientY,
            active: true,
            overIdx,
          }
        : null,
    );
  };

  const handleSlotPointerEnd = (e: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    if (!dragState) return;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // 忽略释放异常
    }
    const { fromIdx, active, overIdx } = dragState;
    setDragState(null);
    if (cancelled) return;

    if (active) {
      setSwapOriginIdx(null);
      if (overIdx !== null && overIdx !== fromIdx && overIdx < partyUnits.length) {
        doSwapPartySlots(fromIdx, overIdx);
      }
    } else {
      handleSlotTap(fromIdx);
    }
  };

  const draggedUnit = dragState?.active ? partyUnits[dragState.fromIdx] : null;

  return (
    <div className="space-y-2.5">
      {/* 1. 单行紧凑驿馆顶栏：左侧精简概览，右侧固定放【羁绊】独立页入口 + 【休整】按钮 */}
      <div
        className={`flex flex-nowrap items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 shadow-sm ${
          partyInjured ? 'border-rose-500 bg-rose-50' : 'border-[#d8c8a8] bg-[#fcf8ee]'
        }`}
      >
        <div className="min-w-0 flex-1">
          <h2
            className={`font-title truncate text-sm sm:text-base ${
              partyInjured ? 'text-rose-800' : 'text-[#1e1915]'
            }`}
          >
            {partyInjured ? '全队重伤 · 请先休整' : '江湖驿馆'}
          </h2>
          <p className="text-[11px] text-[#5c4f41] tabular-nums">
            出战 {gameState.partyIds.length}/{MAX_PARTY_SIZE} · 名册 {gameState.roster.length} 人
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => openSubPage('bonds')}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-[#c68b2c] bg-[#fff8e6] px-2.5 py-1.5 text-xs font-extrabold text-[#6e3b12] shadow-sm active:scale-95 tabular-nums"
          >
            <Link2 className="h-3.5 w-3.5 shrink-0 text-[#b8332a]" />
            <span>羁绊{activeBonds.length > 0 ? `(${activeBonds.length})` : ''}</span>
          </button>

          <button
            type="button"
            onClick={doRestAtTavern}
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-extrabold shadow active:scale-95 ${
              partyInjured
                ? 'animate-pulse bg-[#b8332a] text-white'
                : partyNeedsHeal
                  ? 'bg-[#2a6f4e] text-white'
                  : 'border border-[#2a6f4e]/40 bg-emerald-50 text-[#2a6f4e]'
            }`}
          >
            <HeartPulse className="h-3.5 w-3.5 shrink-0" />
            <span>休整</span>
          </button>
        </div>
      </div>

      {/* 2. 出战站位条（支持手机/PC 直接按住拖动换位，同时保留轻点互换兜底） */}
      <section className="rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] p-2.5 shadow-sm">
        <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1 truncate font-extrabold text-[#5c3d15]">
            <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#b8332a]" />
            <span className="truncate">
              {dragState?.active
                ? '拖动至目标站位松手即可互换'
                : swapOriginIdx !== null
                  ? `已选 ${swapOriginIdx + 1}号位，再点另一位互换`
                  : '出战站位 · 按住拖动可调整顺序'}
            </span>
          </span>
          {swapOriginIdx !== null && (
            <button
              type="button"
              onClick={() => setSwapOriginIdx(null)}
              className="shrink-0 font-bold text-[#b8332a]"
            >
              取消
            </button>
          )}
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {Array.from({ length: MAX_PARTY_SIZE }).map((_, slotIdx) => {
            const unit = partyUnits[slotIdx];
            const isFront = slotIdx % 2 === 0;
            const isPicked = swapOriginIdx === slotIdx;
            const isDraggingSource = Boolean(dragState?.active && dragState.fromIdx === slotIdx);
            const isDropTarget = Boolean(
              dragState?.active &&
                dragState.overIdx === slotIdx &&
                dragState.fromIdx !== slotIdx,
            );

            if (!unit) {
              return (
                <div
                  key={`empty_slot_${slotIdx}`}
                  ref={(el) => {
                    slotRefs.current[slotIdx] = el;
                  }}
                  className="flex min-h-[82px] flex-col items-center justify-center rounded-xl border border-dashed border-[#cbb794] bg-[#f4ecdb]/70 px-1 py-2 text-center"
                >
                  <span className="text-[10px] font-bold text-[#8a7965]">
                    {slotIdx + 1}号·{isFront ? '前' : '后'}
                  </span>
                  <span className="mt-1 text-[10px] text-[#a0907b]">空位</span>
                </div>
              );
            }

            const qStyle = QUALITY_STYLE[unit.quality ?? 'common'] ?? QUALITY_STYLE.common;
            const fStyle = FACTION_STYLE[unit.faction];

            return (
              <div
                key={unit.uid}
                ref={(el) => {
                  slotRefs.current[slotIdx] = el;
                }}
                onPointerDown={(e) => handleSlotPointerDown(slotIdx, e)}
                onPointerMove={handleSlotPointerMove}
                onPointerUp={(e) => handleSlotPointerEnd(e, false)}
                onPointerCancel={(e) => handleSlotPointerEnd(e, true)}
                className={`relative flex min-h-[82px] cursor-grab select-none touch-none flex-col items-center justify-between rounded-xl border-2 px-1 py-1.5 text-center transition active:cursor-grabbing ${
                  isDraggingSource
                    ? 'border-dashed border-[#b8332a]/60 bg-[#f4ecdb] opacity-40'
                    : isDropTarget
                      ? 'scale-[1.03] border-emerald-500 bg-emerald-50 ring-2 ring-emerald-400/40'
                      : isPicked
                        ? 'border-[#b8332a] bg-[#fff5eb] ring-2 ring-[#b8332a]/25'
                        : swapOriginIdx !== null
                          ? 'border-emerald-500 bg-emerald-50/50'
                          : 'border-[#dfd0b3] bg-white'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-0.5 px-0.5">
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${
                      isFront ? 'bg-[#b8332a]/15 text-[#b8332a]' : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {slotIdx + 1}·{isFront ? '前' : '后'}
                  </span>
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${fStyle.cls}`}
                  >
                    {fStyle.label}
                  </span>
                </div>

                <div className={`my-0.5 rounded-lg border p-0.5 ${qStyle.ringCls}`}>
                  <ChibiAvatar appearance={unit.appearance} size={34} />
                </div>

                <span className="w-full truncate text-[11px] font-extrabold text-[#1e1915]">
                  {isDropTarget ? '松手换位' : formatSlotShortName(unit.name)}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 3. 英雄状态 + 魏/蜀/吴/群分阵营筛选区 */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          {/* 出战状态筛选 */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'all', label: `全部 ${gameState.roster.length}` },
                { id: 'party', label: `出战 ${gameState.partyIds.length}` },
                {
                  id: 'bench',
                  label: `寄存 ${Math.max(0, gameState.roster.length - gameState.partyIds.length)}`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setRosterFilter(tab.id);
                  setConfirmDismissUid(null);
                }}
                className={`rounded-lg border px-2 py-1 text-xs font-bold transition tabular-nums ${
                  rosterFilter === tab.id
                    ? 'border-[#2b221c] bg-[#2b221c] text-[#f4d58d]'
                    : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* 魏/蜀/吴/群阵营筛选 */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setFactionFilter('all');
                setConfirmDismissUid(null);
              }}
              className={`rounded-lg border px-2 py-1 text-xs font-bold transition ${
                factionFilter === 'all'
                  ? 'border-[#b8332a] bg-[#b8332a] text-white'
                  : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
              }`}
            >
              全阵营
            </button>
            {FACTION_ORDER.map((faction) => {
              const fStyle = FACTION_STYLE[faction];
              const count = factionCounts[faction];
              const active = factionFilter === faction;
              return (
                <button
                  key={faction}
                  type="button"
                  onClick={() => {
                    setFactionFilter(faction);
                    setConfirmDismissUid(null);
                  }}
                  className={`rounded-lg border px-2 py-1 text-xs font-bold transition tabular-nums ${
                    active
                      ? fStyle.pillActiveCls
                      : count === 0
                        ? 'border-[#e0d4be] bg-[#f4ecdb] text-[#9b8a74]'
                        : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
                  }`}
                >
                  {fStyle.label}
                  <span className="ml-0.5 text-[10px] opacity-85">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. 随从卡片列表（带阵营色左边条，严格跟随 1->2->3->4 号站位顺序展示） */}
      {filteredRoster.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cbb794] bg-[#fcf8ee] p-6 text-center text-xs text-[#7a6855]">
          当前筛选条件下暂无英雄，可切换其他阵营或前往战场招降名将！
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          {filteredRoster.map((unit) => {
            const slotIdx = gameState.partyIds.indexOf(unit.uid);
            const inParty = slotIdx >= 0;
            const stats = computeUnitStatsInGame(gameState, unit);
            const qStyle = QUALITY_STYLE[unit.quality ?? 'common'] ?? QUALITY_STYLE.common;
            const fStyle = FACTION_STYLE[unit.faction];
            const equippedCount = EQUIP_SLOTS.filter((s) => Boolean(unit.equipment?.[s.slot])).length;
            const criticallyInjured = unit.hp <= 1;
            const star = unit.star ?? 0;
            const benchDupes =
              (benchCountByTemplate.get(unit.templateId) ?? 0) - (!inParty && !unit.isHero ? 1 : 0);
            const canFuseStar = !unit.isHero && star < MAX_UNIT_STAR && benchDupes > 0;
            const isConfirmingDismiss = confirmDismissUid === unit.uid;
            const dismissPreview = !unit.isHero && !inParty ? calcDismissRewards(unit) : null;

            return (
              <div
                key={unit.uid}
                onClick={() => openSubPage('train', unit.uid)}
                className={`cursor-pointer rounded-xl border-2 border-l-4 p-2.5 transition active:scale-[0.99] ${fStyle.borderLeftCls} ${
                  criticallyInjured
                    ? 'border-rose-400 bg-rose-50/70'
                    : inParty
                      ? 'border-[#2a6f4e]/65 bg-[#fcf8ee] hover:border-[#b8332a]'
                      : 'border-[#d8c8a8] bg-[#f4ecdb] hover:border-[#b8332a]'
                }`}
              >
                <div className="flex items-start gap-2.5">
                  <div className={`rounded-xl border-2 p-0.5 ${qStyle.ringCls}`}>
                    <ChibiAvatar appearance={unit.appearance} size={50} />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      {inParty && (
                        <span className="rounded bg-[#2a6f4e] px-1.5 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                          {slotIdx + 1}号位
                        </span>
                      )}
                      <FactionBadge faction={unit.faction} compact />
                      <QualityBadge quality={unit.quality} />
                      <span className="truncate text-sm font-bold text-[#1e1915]">{unit.name}</span>
                      {star > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1 py-0.5 text-[10px] font-extrabold text-amber-800 tabular-nums">
                          <Star className="h-2.5 w-2.5 fill-amber-500 text-amber-500" />
                          {star}
                        </span>
                      )}
                      <span className="rounded bg-[#2b221c] px-1.5 py-0.5 text-[11px] font-bold text-[#f4d58d] tabular-nums">
                        Lv.{unit.level}
                      </span>
                      <InnateTraitBadge traitId={unit.innateTraitId} compact />
                      {canFuseStar && (
                        <span className="rounded bg-[#b8332a] px-1.5 py-0.5 text-[9px] font-extrabold text-white">
                          可合魄升星
                        </span>
                      )}
                    </div>

                    <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 text-xs font-bold tabular-nums">
                      <span className={criticallyInjured ? 'text-rose-700' : 'text-[#227a4d]'}>
                        生 {unit.hp}/{stats.maxHp}
                        {criticallyInjured ? '(重伤)' : ''}
                      </span>
                      <span className="text-[#1d4e89]">
                        气 {unit.mp}/{stats.maxMp}
                      </span>
                      <span className="text-[#6e3b12]">
                        攻 {stats.atk} · 防 {stats.def}
                      </span>
                      <span className="text-[#5c3d7a]">
                        速 {stats.spd} · 装 {equippedCount}/5
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#e5d8bd] pt-2">
                  <div className="flex flex-wrap gap-1">
                    {unit.skillIds
                      .filter((id) => id !== 'basic_attack')
                      .slice(0, 3)
                      .map((sid) => (
                        <span
                          key={sid}
                          className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[11px] font-bold text-[#4a351e]"
                        >
                          {SKILLS[sid]?.name ?? sid}
                        </span>
                      ))}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openSubPage('train', unit.uid);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#b8332a] px-2.5 py-1 text-xs font-bold text-white active:scale-95"
                    >
                      <SlidersHorizontal className="h-3 w-3" />
                      培养
                    </button>
                    {unit.isHero ? (
                      <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#b8332a]/15 px-2 py-1 text-[11px] font-bold text-[#b8332a]">
                        <Users className="h-3 w-3" />
                        主将
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSwapOriginIdx(null);
                            setConfirmDismissUid(null);
                            doToggleParty(unit.uid);
                          }}
                          className={`rounded-lg px-2.5 py-1 text-xs font-bold active:scale-95 ${
                            inParty
                              ? 'border border-[#9a8668] bg-white text-[#4a3e33]'
                              : 'bg-[#2a6f4e] text-white'
                          }`}
                        >
                          {inParty ? '寄存' : '出战'}
                        </button>
                        {!inParty && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDismissUid(isConfirmingDismiss ? null : unit.uid);
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-rose-300 bg-rose-50 px-2 py-1 text-xs font-bold text-rose-800 active:scale-95"
                          >
                            <UserMinus className="h-3 w-3" />
                            遣散
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {isConfirmingDismiss && dismissPreview && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-300 bg-rose-50 px-2.5 py-2 text-xs text-rose-950"
                  >
                    <span className="tabular-nums">
                      遣散传功可得：<strong>{dismissPreview.gold}铜</strong>
                      {dismissPreview.pages > 0 ? ` · 残页×${dismissPreview.pages}` : ''}
                      {dismissPreview.pills > 0 ? ` · 洗髓丹×${dismissPreview.pills}` : ''}
                      （装备自动退还，图鉴永久保留）
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmDismissUid(null)}
                        className="rounded-md border border-[#cbb794] bg-white px-2 py-1 text-xs font-bold text-[#5c4f41]"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmDismissUid(null);
                          doDismissFollower(unit.uid);
                        }}
                        className="rounded-md bg-[#b8332a] px-2.5 py-1 text-xs font-extrabold text-white"
                      >
                        确认遣散
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 拖拽中的悬浮跟随武将预览卡 */}
      {dragState?.active && draggedUnit && (
        <div
          style={{ left: dragState.curX, top: dragState.curY }}
          className="pointer-events-none fixed z-50 flex w-20 -translate-x-1/2 -translate-y-1/2 rotate-2 scale-105 flex-col items-center rounded-xl border-2 border-[#b8332a] bg-[#fffaf0]/95 px-1.5 py-1.5 text-center shadow-2xl"
        >
          <ChibiAvatar appearance={draggedUnit.appearance} size={38} />
          <span className="mt-0.5 w-full truncate text-[10px] font-extrabold text-[#1e1915]">
            {formatSlotShortName(draggedUnit.name)}
          </span>
        </div>
      )}
    </div>
  );
}
