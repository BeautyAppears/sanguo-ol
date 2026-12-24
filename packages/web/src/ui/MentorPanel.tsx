import { getUnlockedMentorLetters, HERO_CLASSES, ITEMS } from '@sanguo/core';
import { CheckCircle2, Gift, Mail, Sparkles } from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

export function MentorPanel() {
  const { gameState, doClaimMentorLetter, openStory } = useGameStore();
  if (!gameState) return null;

  const letters = getUnlockedMentorLetters(gameState);

  return (
    <div className="space-y-4">
      {/* 师父名片 */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="rounded-xl border-2 border-[#c68b2c] bg-[#fffaf0] p-1">
            <ChibiAvatar appearance={HERO_CLASSES.ranger.appearance} size={60} />
          </div>
          <div>
            <h2 className="font-title text-lg text-[#1e1915]">师门飞鸽 · 游侠师父</h2>
            <p className="mt-0.5 text-sm text-[#5c4f41]">
              当年收你为徒、送你双盗贼的江湖前辈，随时为你传书指点 BOSS 破招技巧。
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openStory('prologue_mentor')}
          className="rounded-xl border border-[#c2ae89] bg-[#efe5cf] px-3 py-2 text-xs font-bold text-[#3d3227] active:scale-95"
        >
          重温拜师剧情
        </button>
      </div>

      {/* 书信列表 */}
      <div className="space-y-3">
        {letters.map((letter) => {
          const claimed = gameState.claimedLetterIds.includes(letter.id);
          const hasGifts = Boolean(letter.giftGold || (letter.giftItems && letter.giftItems.length > 0));

          return (
            <article
              key={letter.id}
              className="rounded-2xl border-2 border-[#d8c8a8] bg-[#fcf8ee] p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Mail className="h-5 w-5 text-[#b8332a]" />
                  <div>
                    <h3 className="text-base font-bold text-[#1e1915]">{letter.title}</h3>
                    <span className="text-xs font-semibold text-[#786855]">
                      发信人：{letter.sender} · {letter.unlockCondition}
                    </span>
                  </div>
                </div>
                {claimed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    已领赠礼
                  </span>
                )}
              </div>

              <div className="mt-3 space-y-2 rounded-xl border border-[#e6dac2] bg-white p-3.5 text-sm leading-relaxed text-[#2b241e]">
                {letter.body.map((para) => (
                  <p key={para}>{para}</p>
                ))}
              </div>

              {letter.tacticalTip && (
                <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#fdf4df] px-3 py-2 text-xs font-semibold text-[#6e3b12]">
                  <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#c68b2c]" />
                  <span>{letter.tacticalTip}</span>
                </div>
              )}

              {hasGifts && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#e5d8bd] pt-3">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-[#5c3d15]">
                    <span>随信附赠：</span>
                    {letter.giftGold && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-amber-900 tabular-nums">
                        {letter.giftGold} 铜钱
                      </span>
                    )}
                    {letter.giftItems?.map((g) => (
                      <span
                        key={g.itemId}
                        className="rounded bg-[#efe3c8] px-2 py-0.5 text-[#4a351e] tabular-nums"
                      >
                        {ITEMS[g.itemId]?.name} ×{g.quantity}
                      </span>
                    ))}
                  </div>

                  {!claimed && (
                    <button
                      type="button"
                      onClick={() => doClaimMentorLetter(letter.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#b8332a] px-4 py-2 text-sm font-bold text-white shadow active:scale-95"
                    >
                      <Gift className="h-4 w-4" />
                      收下师父赠礼
                    </button>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
