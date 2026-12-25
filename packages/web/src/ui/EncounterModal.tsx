import { getEncounterDef, ITEMS, type PlayerReputation } from '@sanguo/core';
import { Compass, Coins, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

interface ResolvedView {
  epilogue: string;
  goldDelta?: number;
  items?: Array<{ itemId: string; quantity: number }>;
  reputationDelta?: Partial<PlayerReputation>;
}

/**
 * 江湖微奇遇互动弹窗：
 * 展示三国风味随机奇遇抉择与即时声望/物资回响，零远距离 X，单手顺畅完成抉择与收礼。
 */
export function EncounterModal() {
  const { activeEncounterId, gameState, doResolveEncounterChoice, closeEncounter } = useGameStore();
  const [resolved, setResolved] = useState<ResolvedView | null>(null);

  useEffect(() => {
    setResolved(null);
  }, [activeEncounterId]);

  if (!activeEncounterId || !gameState) return null;
  const enc = getEncounterDef(activeEncounterId);
  if (!enc) return null;

  const handleChoose = (optionId: string) => {
    const res = doResolveEncounterChoice(enc.id, optionId);
    if (res) {
      setResolved(res);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-3 sm:items-center sm:p-4">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl safe-bottom">
        {/* 顶部古风奇遇匾额 */}
        <div className="border-b border-[#3a4254] bg-gradient-to-r from-[#1d2536] via-[#27201c] to-[#1d2536] px-4 py-3 text-[#fdf6e3]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[#c68b2c] px-2 py-0.5 text-[11px] font-extrabold text-slate-950">
              <Compass className="h-3 w-3" />
              {enc.tag}
            </span>
            <h3 className="font-title truncate text-lg text-white">{enc.title}</h3>
          </div>
        </div>

        {/* 主体内容 */}
        <div className="space-y-3.5 p-4">
          {!resolved ? (
            <>
              <div className="rounded-xl border border-[#dfd0b3] bg-white p-3.5 text-sm leading-relaxed text-[#2b241e]">
                {enc.description}
              </div>

              <div className="space-y-2">
                {enc.options.map((opt) => {
                  const lackingGold = Boolean(opt.costGold && gameState.gold < opt.costGold);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={lackingGold}
                      onClick={() => handleChoose(opt.id)}
                      className="flex w-full flex-col items-start rounded-xl border-2 border-[#d4be94] bg-[#fffaf0] px-3.5 py-2.5 text-left shadow-sm transition hover:border-[#b8332a] hover:bg-white active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="flex w-full items-center justify-between gap-2">
                        <span className="text-sm font-extrabold text-[#1e1915]">{opt.label}</span>
                        {opt.costGold ? (
                          <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-extrabold text-amber-900 tabular-nums">
                            <Coins className="h-3 w-3" />
                            {opt.costGold}铜
                          </span>
                        ) : null}
                      </div>
                      <span className="mt-1 text-xs font-semibold text-[#6e5c4a]">
                        {lackingGold ? `铜钱不足（需 ${opt.costGold} 铜）` : opt.subtitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-[#dfd0b3] bg-white p-3.5 text-sm leading-relaxed text-[#2b241e]">
                {resolved.epilogue}
              </div>

              {/* 奇遇收获与三维声望回响徽章 */}
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#e3c999] bg-[#fdf4df] p-3 text-xs font-extrabold tabular-nums">
                {resolved.goldDelta !== undefined && resolved.goldDelta !== 0 && (
                  <span
                    className={`rounded-lg px-2 py-1 ${
                      resolved.goldDelta > 0
                        ? 'bg-amber-200 text-amber-950'
                        : 'bg-stone-200 text-stone-700'
                    }`}
                  >
                    铜钱 {resolved.goldDelta > 0 ? `+${resolved.goldDelta}` : resolved.goldDelta}
                  </span>
                )}
                {resolved.items?.map((it) => (
                  <span
                    key={it.itemId}
                    className="rounded-lg bg-emerald-100 px-2 py-1 text-emerald-900"
                  >
                    {ITEMS[it.itemId]?.name ?? it.itemId} ×{it.quantity}
                  </span>
                ))}
                {resolved.reputationDelta?.benevolence ? (
                  <span className="rounded-lg bg-teal-100 px-2 py-1 text-teal-900">
                    仁义 +{resolved.reputationDelta.benevolence}
                  </span>
                ) : null}
                {resolved.reputationDelta?.prestige ? (
                  <span className="rounded-lg bg-rose-100 px-2 py-1 text-rose-900">
                    威望 +{resolved.reputationDelta.prestige}
                  </span>
                ) : null}
                {resolved.reputationDelta?.wisdom ? (
                  <span className="rounded-lg bg-indigo-100 px-2 py-1 text-indigo-900">
                    智谋 +{resolved.reputationDelta.wisdom}
                  </span>
                ) : null}
              </div>

              <button
                type="button"
                onClick={closeEncounter}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#2a6f4e] py-3 text-sm font-extrabold text-white shadow active:scale-[0.98]"
              >
                <Sparkles className="h-4 w-4" />
                收下收获，继续闯荡
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
