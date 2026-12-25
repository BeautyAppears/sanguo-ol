import {
  calcDismissRewards,
  CODEX_UNIT_IDS,
  computeActivePartyBonds,
  computeCodexBonus,
  computeUnitStatsInGame,
  EQUIP_SLOTS,
  hasCriticallyInjuredParty,
  HERO_BONDS,
  MAX_PARTY_SIZE,
  MAX_UNIT_STAR,
  SKILLS,
  UNIT_TEMPLATES,
} from '@sanguo/core';
import {
  ArrowLeftRight,
  BookMarked,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Link2,
  SlidersHorizontal,
  Star,
  UserMinus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge, QUALITY_STYLE, QualityBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type RosterFilter = 'all' | 'party' | 'bench';

/** 驿馆随从名册：支持 1~4 号位快捷换位、实时阵营/情缘羁绊与名将谱查看、寄存随从遣散与同名合魄入口 */
export function TavernPanel() {
  const {
    gameState,
    doRestAtTavern,
    doToggleParty,
    doMovePartySlot,
    doSwapPartySlots,
    doDismissFollower,
    openSubPage,
  } = useGameStore();
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  const [swapOriginIdx, setSwapOriginIdx] = useState<number | null>(null);
  const [showBondsDrawer, setShowBondsDrawer] = useState(false);
  const [confirmDismissUid, setConfirmDismissUid] = useState<string | null>(null);

  if (!gameState) return null;

  const ownedPills = gameState.inventory.xi_sui_dan ?? 0;
  const partyInjured = hasCriticallyInjuredParty(gameState);

  const partyUnits = gameState.partyIds
    .map((id) => gameState.roster.find((u) => u.uid === id))
    .filter((u): u is (typeof gameState.roster)[number] => Boolean(u));

  const { bonds: activeBonds } = computeActivePartyBonds(partyUnits);
  const codex = computeCodexBonus(gameState.unlockedCodexIds);
  const unlockedSet = new Set(gameState.unlockedCodexIds ?? []);

  // 统计每个模板在寄存仓中闲置的数量，便于主力卡高亮「可升星」提示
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

  const filteredRoster = sortedRoster.filter((u) => {
    const inParty = gameState.partyIds.includes(u.uid);
    if (rosterFilter === 'party') return inParty;
    if (rosterFilter === 'bench') return !inParty;
    return true;
  });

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

  return (
    <div className="space-y-3">
      {/* 驿馆顶栏与免费一键休整 */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 px-3 py-2.5 shadow-sm ${
          partyInjured ? 'border-rose-500 bg-rose-50' : 'border-[#d8c8a8] bg-[#fcf8ee]'
        }`}
      >
        <div>
          <h2 className="font-title text-base text-[#1e1915]">
            {partyInjured ? '全队重伤归来 · 请先免费休整！' : '江湖驿馆 · 站位与羁绊'}
          </h2>
          <p className="text-xs text-[#5c4f41] tabular-nums">
            出战 {gameState.partyIds.length}/{MAX_PARTY_SIZE} 人 · 名册 {gameState.roster.length} 人 · 洗髓丹 {ownedPills} 颗
          </p>
        </div>
        <button
          type="button"
          onClick={doRestAtTavern}
          className={`inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-extrabold text-white shadow active:scale-95 sm:text-sm ${
            partyInjured ? 'animate-pulse bg-[#b8332a]' : 'bg-[#2a6f4e]'
          }`}
        >
          <HeartPulse className="h-4 w-4" />
          {partyInjured ? '立即免费休整回满！' : '免费休整'}
        </button>
      </div>

      {/* 快速出战阵型站位条（1/3号前排 · 2/4号后排，点两位秒互换） */}
      <section className="rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] p-2.5 shadow-sm">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#5c3d15]">
            <ArrowLeftRight className="h-3.5 w-3.5 text-[#b8332a]" />
            出战站位（{swapOriginIdx !== null ? `已选 ${swapOriginIdx + 1}号位，再点另一位互换` : '点两位互换，或 ‹ › 挪位'}）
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

            if (!unit) {
              return (
                <div
                  key={`empty_slot_${slotIdx}`}
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#cbb794] bg-[#f4ecdb]/70 px-1 py-2 text-center"
                >
                  <span className="text-[10px] font-bold text-[#8a7965]">
                    {slotIdx + 1}号·{isFront ? '前' : '后'}
                  </span>
                  <span className="mt-1 text-[10px] text-[#a0907b]">空位</span>
                </div>
              );
            }

            const qStyle = QUALITY_STYLE[unit.quality ?? 'common'] ?? QUALITY_STYLE.common;
            return (
              <div
                key={unit.uid}
                className={`flex flex-col items-center rounded-xl border-2 px-1 py-1.5 text-center transition ${
                  isPicked
                    ? 'border-[#b8332a] bg-[#fff5eb] ring-2 ring-[#b8332a]/25'
                    : swapOriginIdx !== null
                      ? 'border-emerald-500 bg-emerald-50/50'
                      : 'border-[#dfd0b3] bg-white'
                }`}
              >
                <button
                  type="button"
                  onClick={() => handleSlotTap(slotIdx)}
                  className="flex w-full flex-col items-center focus:outline-none"
                >
                  <span
                    className={`rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${
                      isFront ? 'bg-[#b8332a]/15 text-[#b8332a]' : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {slotIdx + 1}号·{isFront ? '前' : '后'}
                  </span>
                  <div className={`mt-1 rounded-lg border p-0.5 ${qStyle.ringCls}`}>
                    <ChibiAvatar appearance={unit.appearance} size={34} />
                  </div>
                  <span className="mt-1 w-full truncate text-[10px] font-extrabold text-[#1e1915]">
                    {unit.name}
                  </span>
                </button>

                {partyUnits.length > 1 && (
                  <div className="mt-1 flex w-full items-center justify-center gap-1">
                    <button
                      type="button"
                      aria-label={`将${unit.name}向前移一位`}
                      disabled={slotIdx === 0}
                      onClick={() => {
                        setSwapOriginIdx(null);
                        doMovePartySlot(unit.uid, -1);
                      }}
                      className="rounded border border-[#d8c8a8] bg-[#f7efdc] p-0.5 text-[#5c4f41] active:scale-90 disabled:opacity-30"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      aria-label={`将${unit.name}向后移一位`}
                      disabled={slotIdx === partyUnits.length - 1}
                      onClick={() => {
                        setSwapOriginIdx(null);
                        doMovePartySlot(unit.uid, 1);
                      }}
                      className="rounded border border-[#d8c8a8] bg-[#f7efdc] p-0.5 text-[#5c4f41] active:scale-90 disabled:opacity-30"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 当前生效羁绊 & 名将谱图鉴总览条 */}
      <button
        type="button"
        onClick={() => setShowBondsDrawer(true)}
        className="flex w-full flex-col gap-1.5 rounded-xl border border-[#d6b885] bg-[#fffaf0] px-3 py-2 text-left shadow-sm active:scale-[0.99]"
      >
        <div className="flex w-full items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-extrabold text-[#6e3b12]">
            <Link2 className="h-3.5 w-3.5 text-[#b8332a]" />
            阵型羁绊（{activeBonds.length}条生效）
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-bold text-amber-900 tabular-nums">
            <BookMarked className="h-3 w-3" />
            名将谱 {codex.unlockedCount}/{codex.totalCount}（+{Math.round(codex.hpAtkDefPct * 1000) / 10}%生攻防）
          </span>
        </div>
        {activeBonds.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {activeBonds.map((b) => (
              <span
                key={b.id}
                className={`rounded-md px-1.5 py-0.5 text-[10px] font-extrabold ${
                  b.category === 'hero'
                    ? 'bg-[#b8332a]/15 text-[#9a261f]'
                    : 'bg-emerald-100 text-emerald-900'
                }`}
              >
                ★ {b.name}：{b.summary}
              </span>
            ))}
          </div>
        ) : (
          <span className="text-[11px] text-[#7a6855]">
            点此查看全阵营共鸣与三国名将情缘配方（上阵同阵营 2+ 人或对应名将即全队生效！）
          </span>
        )}
      </button>

      {/* 随从筛选条 */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'all', label: `全部 (${gameState.roster.length})` },
            { id: 'party', label: `出战中 (${gameState.partyIds.length})` },
            {
              id: 'bench',
              label: `驿馆寄存 (${Math.max(0, gameState.roster.length - gameState.partyIds.length)})`,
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
            className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition tabular-nums ${
              rosterFilter === tab.id
                ? 'border-[#b8332a] bg-[#b8332a] text-white'
                : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 随从卡片列表（严格跟随 1->2->3->4 号站位顺序展示） */}
      <div className="grid gap-2 sm:grid-cols-2">
        {filteredRoster.map((unit) => {
          const slotIdx = gameState.partyIds.indexOf(unit.uid);
          const inParty = slotIdx >= 0;
          const stats = computeUnitStatsInGame(gameState, unit);
          const qStyle = QUALITY_STYLE[unit.quality ?? 'common'] ?? QUALITY_STYLE.common;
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
              className={`cursor-pointer rounded-xl border-2 p-2.5 transition active:scale-[0.99] ${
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

      {/* 阵型羁绊 & 群雄名将谱底部抽屉（单手底部关闭，零远距离 X） */}
      {showBondsDrawer && (
        <div
          onClick={() => setShowBondsDrawer(false)}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border-t-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl safe-bottom"
          >
            <div className="shrink-0 border-b border-[#dfd0b3] bg-[#fcf8ee] px-4 py-3">
              <h3 className="font-title text-base text-[#1e1915]">阵营共鸣 · 名将情缘 · 群雄名将谱</h3>
              <p className="mt-0.5 text-xs text-[#5c4f41]">
                羁绊在出战队列中即时生效；名将谱点亮即永久为全队提供常驻加成（遣散不掉进度）。
              </p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-4 py-3 text-xs">
              <div>
                <h4 className="mb-1.5 font-extrabold text-[#6e3b12]">一、名将情缘羁绊（全队生效）</h4>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {HERO_BONDS.map((hb) => {
                    const active = hb.check(partyUnits);
                    return (
                      <div
                        key={hb.id}
                        className={`rounded-xl border p-2.5 ${
                          active
                            ? 'border-emerald-500 bg-emerald-50 text-emerald-950'
                            : 'border-[#dfd0b3] bg-white text-[#4a3e33]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-extrabold">【{hb.name}】</span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              active ? 'bg-emerald-600 text-white' : 'bg-[#efe5cf] text-[#7a6855]'
                            }`}
                          >
                            {active ? '已激活' : hb.requirementText}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] font-semibold">{hb.summary}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <h4 className="mb-1.5 font-extrabold text-[#6e3b12]">二、四大阵营共鸣（上阵同阵营 2/3/4 人）</h4>
                <div className="grid grid-cols-2 gap-1.5">
                  <div className="rounded-xl border border-[#dfd0b3] bg-white p-2">
                    <div className="font-extrabold text-[#1d4e89]">魏武谋略</div>
                    <p className="mt-0.5 text-[11px] text-[#5c4f41]">真气 +12/22/32% · 防御 +8/15/22%</p>
                  </div>
                  <div className="rounded-xl border border-[#dfd0b3] bg-white p-2">
                    <div className="font-extrabold text-[#2a6f4e]">蜀汉忠义</div>
                    <p className="mt-0.5 text-[11px] text-[#5c4f41]">攻击 +8/15/24% · 生命 +8/14/22%</p>
                  </div>
                  <div className="rounded-xl border border-[#dfd0b3] bg-white p-2">
                    <div className="font-extrabold text-[#b8332a]">东吴水火</div>
                    <p className="mt-0.5 text-[11px] text-[#5c4f41]">攻击 +10/18/26% · 速度 +4/7/10%</p>
                  </div>
                  <div className="rounded-xl border border-[#dfd0b3] bg-white p-2">
                    <div className="font-extrabold text-[#6b3fa0]">群雄逐鹿</div>
                    <p className="mt-0.5 text-[11px] text-[#5c4f41]">生命 +10/18/28% · 速度 +5/8/12%</p>
                  </div>
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <h4 className="font-extrabold text-[#6e3b12]">
                    三、群雄名将谱（已收录 {codex.unlockedCount}/{codex.totalCount}）
                  </h4>
                  <span className="font-bold text-[#2a6f4e] tabular-nums">
                    全队生/攻/防 +{Math.round(codex.hpAtkDefPct * 1000) / 10}%
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
                  {CODEX_UNIT_IDS.map((tplId) => {
                    const tpl = UNIT_TEMPLATES[tplId];
                    if (!tpl) return null;
                    const unlocked = unlockedSet.has(tplId);
                    return (
                      <div
                        key={tplId}
                        className={`flex items-center gap-1.5 rounded-lg border p-1.5 ${
                          unlocked
                            ? 'border-amber-400 bg-white'
                            : 'border-[#dfd0b3] bg-[#ece3cf]/70 opacity-60 grayscale'
                        }`}
                      >
                        <ChibiAvatar appearance={tpl.appearance} size={26} />
                        <div className="min-w-0">
                          <div className="truncate text-[11px] font-extrabold text-[#1e1915]">
                            {tpl.name}
                          </div>
                          <div className="text-[9px] font-bold text-[#7a6855]">
                            {unlocked ? '已收录' : '未招降'}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="shrink-0 border-t border-[#dfd0b3] bg-[#fcf8ee] p-3">
              <button
                type="button"
                onClick={() => setShowBondsDrawer(false)}
                className="w-full rounded-xl bg-[#2a6f4e] py-2.5 text-sm font-extrabold text-white active:scale-[0.99]"
              >
                收起羁绊与名将谱
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
