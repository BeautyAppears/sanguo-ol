import {
  computeReputationBonus,
  getUnlockedMentorLetters,
  ITEMS,
  UNIT_TEMPLATES,
  type MentorLetter,
} from '@sanguo/core';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Gift,
  HeartHandshake,
  Mail,
  MailOpen,
  Sparkles,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

type GuildSubTab = 'letters' | 'mentorship';

function summarizeGift(letter: MentorLetter): string {
  const parts: string[] = [];
  if (letter.giftGold) parts.push(`${letter.giftGold}铜`);
  for (const g of letter.giftItems ?? []) {
    parts.push(`${ITEMS[g.itemId]?.name ?? g.itemId}×${g.quantity}`);
  }
  return parts.join(' · ');
}

/**
 * 江湖传书与师徒殿：
 * - 【江湖传书】由官方「江湖百晓生 / 官府驿馆」发送攻略指引与阶段补给（支持一键全领与展信浮窗）
 * - 【师徒殿】预留未来联机真实拜师/收徒系统，并在单机下永久铭刻新手村《陌路赠贼》无名侠客纪念碑文
 */
export function MentorPanel() {
  const { gameState, doClaimMentorLetter, doTriggerRoamingEncounter, openStory } = useGameStore();
  const [subTab, setSubTab] = useState<GuildSubTab>('letters');
  const [openLetterId, setOpenLetterId] = useState<string | null>(null);

  if (!gameState) return null;

  const letters = getUnlockedMentorLetters(gameState);
  const unclaimedLetters = letters.filter(
    (l) => !gameState.claimedLetterIds.includes(l.id),
  );

  const activeIdx = openLetterId ? letters.findIndex((l) => l.id === openLetterId) : -1;
  const activeLetter = activeIdx >= 0 ? letters[activeIdx] : null;
  const activeClaimed = activeLetter
    ? gameState.claimedLetterIds.includes(activeLetter.id)
    : false;

  const stepLetter = (delta: number) => {
    if (activeIdx < 0 || letters.length <= 1) return;
    const next = (activeIdx + delta + letters.length) % letters.length;
    setOpenLetterId(letters[next].id);
  };

  const handleClaimAll = () => {
    for (const letter of unclaimedLetters) {
      doClaimMentorLetter(letter.id);
    }
  };

  const rep = gameState.reputation ?? { benevolence: 0, prestige: 0, wisdom: 0 };
  const repAura = computeReputationBonus(rep);
  const encounterCharges = gameState.encounterCharges ?? 0;
  const hasPendingEncounter = Boolean(gameState.pendingEncounterId);

  return (
    <div className="space-y-3">
      {/* 顶栏名片 + 主动游历江湖寻奇遇入口 */}
      <div className="space-y-2.5 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="rounded-xl border-2 border-[#c68b2c] bg-[#fffaf0] p-0.5">
              <ChibiAvatar appearance={UNIT_TEMPLATES.wei_xunyou.appearance} size={42} />
            </div>
            <div className="min-w-0">
              <h2 className="font-title truncate text-base text-[#1e1915]">飞鸽江湖 · 侠名与奇遇</h2>
              <p className="truncate text-[11px] text-[#5c4f41]">
                游历抉择涨三维声望，达标自动激活全队常驻光环！
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={doTriggerRoamingEncounter}
              className="inline-flex items-center gap-1 rounded-xl bg-[#b8332a] px-3 py-1.5 text-xs font-extrabold text-white shadow active:scale-95 tabular-nums"
            >
              <Compass className="h-3.5 w-3.5 text-[#fde047]" />
              {hasPendingEncounter
                ? '继续奇遇'
                : encounterCharges > 0
                  ? `游历奇遇(${encounterCharges}免)`
                  : '打听奇遇(80铜)'}
            </button>
            <button
              type="button"
              onClick={() => openStory('prologue_mentor')}
              className="rounded-xl border border-[#c2ae89] bg-[#efe5cf] px-2.5 py-1.5 text-xs font-bold text-[#3d3227] active:scale-95"
            >
              序章
            </button>
          </div>
        </div>

        {/* 三维江湖声望与全队侠名光环进度（手机竖排通栏展示，彻底杜绝省略号） */}
        <div className="grid grid-cols-1 gap-1.5 text-xs tabular-nums sm:grid-cols-3">
          {repAura.tiers.map((t) => {
            const pct = t.nextThreshold
              ? Math.min(100, Math.round((t.value / t.nextThreshold) * 100))
              : 100;
            const barCls =
              t.key === 'benevolence'
                ? 'bg-emerald-600'
                : t.key === 'prestige'
                  ? 'bg-[#b8332a]'
                  : 'bg-indigo-600';
            return (
              <div
                key={t.key}
                className="rounded-xl border border-[#e3d5ba] bg-white px-2.5 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-extrabold text-[#1e1915]">
                    <span>
                      {t.name}
                      {t.tier > 0 ? ` · ${t.tier}阶` : ''}
                    </span>
                    <span className="rounded bg-[#f4ecdb] px-1.5 py-0.5 text-[10px] font-bold text-[#7a542e]">
                      {t.value}
                      {t.nextThreshold ? `/${t.nextThreshold}` : '（满）'}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#2a6f4e] sm:hidden">
                    {t.bonusText}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#ece2cd]">
                  <div className={`h-full transition-all ${barCls}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-1 hidden text-[11px] font-bold text-[#2a6f4e] sm:block">
                  {t.bonusText}
                </div>
              </div>
            );
          })}
        </div>

        {subTab === 'letters' && unclaimedLetters.length > 1 && (
          <button
            type="button"
            onClick={handleClaimAll}
            className="flex w-full items-center justify-center gap-1 rounded-xl bg-[#2a6f4e] py-1.5 text-xs font-extrabold text-white shadow-sm active:scale-[0.99]"
          >
            <Gift className="h-3.5 w-3.5" />
            一键领取全部 {unclaimedLetters.length} 封官方传书补给
          </button>
        )}
      </div>

      {/* 江湖传书 / 师徒殿 切换 */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSubTab('letters')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'letters'
              ? 'border-[#b8332a] bg-[#b8332a] text-white shadow-sm'
              : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
          }`}
        >
          <Mail className="h-4 w-4" />
          江湖传书（官方 {letters.length}）
        </button>
        <button
          type="button"
          onClick={() => setSubTab('mentorship')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-xl border-2 py-2 text-xs font-bold transition sm:text-sm ${
            subTab === 'mentorship'
              ? 'border-[#2a6f4e] bg-[#2a6f4e] text-white shadow-sm'
              : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
          }`}
        >
          <Users className="h-4 w-4" />
          师徒殿 · 江湖志
        </button>
      </div>

      {/* A. 官方江湖传书紧凑信匣 */}
      {subTab === 'letters' && (
        <div className="space-y-2">
          {letters.map((letter) => {
            const claimed = gameState.claimedLetterIds.includes(letter.id);
            const giftText = summarizeGift(letter);

            return (
              <div
                key={letter.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpenLetterId(letter.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenLetterId(letter.id);
                  }
                }}
                className={`flex cursor-pointer items-center justify-between gap-2.5 rounded-xl border-2 px-3 py-2.5 shadow-sm transition active:scale-[0.99] ${
                  claimed
                    ? 'border-[#d8c8a8] bg-[#f7f0e0] opacity-85 hover:border-[#b8332a]/50'
                    : 'border-[#c68b2c] bg-[#fffaf0] hover:border-[#b8332a]'
                }`}
              >
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div
                    className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                      claimed ? 'bg-[#e7dcc5] text-[#6e5c4a]' : 'bg-[#b8332a] text-white'
                    }`}
                  >
                    {claimed ? <MailOpen className="h-5 w-5" /> : <Mail className="h-5 w-5" />}
                    {!claimed && (
                      <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full border-2 border-[#fffaf0] bg-amber-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-sm font-bold text-[#1e1915]">{letter.title}</h3>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-[#6e5c4a]">
                      <span>{letter.sender}</span>
                      {giftText && (
                        <span className="truncate font-bold text-[#9a4b15]">
                          · 补给：{giftText}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {claimed ? (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      查阅
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-[#b8332a] px-2.5 py-1.5 text-xs font-bold text-white shadow-sm">
                      <Gift className="h-3.5 w-3.5" />
                      拆信领礼
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* B. 师徒殿（联机预留 + 新手村无名侠客隐藏奇遇永久纪念碑） */}
      {subTab === 'mentorship' && (
        <div className="space-y-3">
          {/* 无名侠客隐藏奇遇纪念卡 */}
          <section className="overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#fcf8ee] shadow-sm">
            {gameState.flags.strangerGiftTriggered ? (
              <>
                <div className="relative h-32 w-full overflow-hidden bg-[#141923]">
                  <img
                    src="/assets/cg/cg_stranger_gift.webp"
                    alt="陌路奇遇"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#1e1915]/90 via-transparent to-transparent" />
                  <div className="absolute bottom-2.5 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                    <div>
                      <span className="rounded bg-[#b8332a] px-1.5 py-0.5 text-[10px] font-bold">
                        永久奇遇铭刻
                      </span>
                      <h3 className="font-title mt-0.5 text-base">陌路恩情 · 无名侠客</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => openStory('hidden_stranger_gift')}
                      className="rounded-lg border border-white/40 bg-black/45 px-2.5 py-1 text-xs font-bold text-[#fde68a] active:scale-95"
                    >
                      重温奇遇
                    </button>
                  </div>
                </div>
                <div className="p-3.5 text-xs leading-relaxed text-[#4a3e33]">
                  <p>
                    「小兄弟，我看你独自闯荡，实在有些吃力。我这儿有两个不成器的手下，以后就跟着你吧。」
                  </p>
                  <p className="mt-1.5 font-semibold text-[#7a542e]">
                    无名侠客转身离去，消失在人群中。此后，你再也没有见过他。
                  </p>
                </div>
              </>
            ) : (
              <div className="p-4 text-center">
                <HeartHandshake className="mx-auto h-7 w-7 text-[#c68b2c]" />
                <h3 className="font-title mt-1.5 text-base text-[#1e1915]">
                  新手村隐藏奇遇 · 尚未触发
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#6e5c4a]">
                  传闻在城郊官道独自讨伐山贼接连受挫时，会有一位路过的无名侠客驻足相助……
                </p>
              </div>
            )}
          </section>

          {/* 未来联机真实师徒系统预留入口 */}
          <section className="rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Users className="h-4 w-4 text-[#2a6f4e]" />
                <h3 className="font-title text-base text-[#1e1915]">联机师徒殿（扩展预留）</h3>
              </div>
              <span className="rounded bg-[#efe3c8] px-2 py-0.5 text-[11px] font-bold text-[#6e3b12]">
                联机模式开放
              </span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#5c4f41]">
              底层已通过 <code className="rounded bg-[#efe3c8] px-1">MentorPort</code> 预留联机接口。未来开启在线模式后，老玩家可像当年那样收萌新为徒、亲手赠送随从并共享破关心得！
            </p>
          </section>
        </div>
      )}

      {/* 展信底部抽屉（取消右上角远距离 X，全部操作收拢到底部单手区） */}
      {activeLetter && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 sm:items-center sm:p-4"
          onClick={() => setOpenLetterId(null)}
        >
          <div
            className="flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border-t-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl safe-bottom sm:rounded-2xl sm:border-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-white/30 sm:hidden" />
              <h3 className="font-title text-base text-white sm:text-lg">{activeLetter.title}</h3>
              <p className="mt-0.5 text-xs text-[#d6cbb7]">
                署名：{activeLetter.sender} · {activeLetter.unlockCondition}
              </p>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              <div className="space-y-2.5 rounded-xl border border-[#e0d2b6] bg-white p-4 text-sm leading-relaxed text-[#2b241e]">
                {activeLetter.body.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>

              {activeLetter.tacticalTip && (
                <div className="flex items-start gap-2 rounded-xl border border-[#e3c999] bg-[#fdf4df] px-3 py-2.5 text-xs font-semibold leading-relaxed text-[#6e3b12]">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#c68b2c]" />
                  <span>{activeLetter.tacticalTip}</span>
                </div>
              )}

              {(activeLetter.giftGold || (activeLetter.giftItems && activeLetter.giftItems.length > 0)) && (
                <div className="rounded-xl border border-[#dfd0b3] bg-[#fcf8ee] p-3">
                  <div className="mb-2 text-xs font-bold text-[#5c3d15]">官方随信补给：</div>
                  <div className="flex flex-wrap gap-1.5 text-xs font-bold">
                    {activeLetter.giftGold && (
                      <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-900 tabular-nums">
                        {activeLetter.giftGold} 铜钱
                      </span>
                    )}
                    {activeLetter.giftItems?.map((g) => (
                      <span
                        key={g.itemId}
                        className="rounded-lg bg-[#efe3c8] px-2.5 py-1 text-[#4a351e] tabular-nums"
                      >
                        {ITEMS[g.itemId]?.name} ×{g.quantity}
                      </span>
                    ))}
                  </div>

                  <div className="mt-3">
                    {activeClaimed ? (
                      <div className="flex items-center justify-center gap-1 rounded-xl bg-emerald-100 py-2 text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4" />
                        已领取本封传书补给
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => doClaimMentorLetter(activeLetter.id)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b8332a] py-2.5 text-sm font-bold text-white shadow active:scale-[0.98]"
                      >
                        <Gift className="h-4 w-4" />
                        领取传书补给
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-2 border-t border-[#d8c8a8] bg-[#efe5cf] px-3 py-2.5">
              <button
                type="button"
                onClick={() => setOpenLetterId(null)}
                className="rounded-lg border border-[#c2ae89] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#3d3227] active:scale-95"
              >
                关闭
              </button>
              {letters.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => stepLetter(-1)}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-[#c2ae89] bg-white px-2.5 py-1.5 text-xs font-bold text-[#3d3227] active:scale-95"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    上一封
                  </button>
                  <span className="text-xs font-bold text-[#5c4f41] tabular-nums">
                    {activeIdx + 1}/{letters.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => stepLetter(1)}
                    className="inline-flex items-center gap-0.5 rounded-lg border border-[#c2ae89] bg-white px-2.5 py-1.5 text-xs font-bold text-[#3d3227] active:scale-95"
                  >
                    下一封
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
