import {
  GACHA_GOLD_PITY_THRESHOLD,
  GACHA_SINGLE_COST,
  GACHA_TEN_COST,
  GACHA_UNLOCK_LEVEL,
  UNIT_TEMPLATES,
  type GachaRewardItem,
} from '@sanguo/core';
import { ArrowLeft, Gift, Lock, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { InnateTraitBadge } from '../components/FactionBadge.js';
import { YuanbaoIcon } from '../components/YuanbaoIcon.js';
import { useGameStore } from '../stores/useGameStore.js';

interface GachaPageProps {
  onBack: () => void;
}

/**
 * 全屏独立子页面「天命聚宝阁（单抽 / 十连抽）」：
 * - 主角 Lv.5 正式解锁；80 元宝单抽 / 720 元宝十连抽（9 折 + 十连必出紫/金 + 30 抽硬保底出金）；
 * - 紧凑 4 列（桌面 5 列）炫目牌阵，手机一屏零滚动即可尽览十连全部斩获！
 */
export function GachaPage({ onBack }: GachaPageProps) {
  const { gameState, doGachaPull } = useGameStore();
  const [results, setResults] = useState<GachaRewardItem[] | null>(null);
  const [pullKey, setPullKey] = useState(0);

  if (!gameState) return null;

  const heroLevel = gameState.roster.find((u) => u.isHero)?.level ?? 1;
  const unlocked = heroLevel >= GACHA_UNLOCK_LEVEL;
  const yuanbao = gameState.yuanbao ?? 0;
  const pity = gameState.gachaPity ?? 0;
  const toGoldPity = Math.max(1, GACHA_GOLD_PITY_THRESHOLD - pity);
  const pityPct = Math.min(100, Math.round((pity / GACHA_GOLD_PITY_THRESHOLD) * 100));

  const handlePull = (count: 1 | 10) => {
    const rewards = doGachaPull(count);
    if (rewards) {
      setResults(rewards);
      setPullKey((k) => k + 1);
    }
  };

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#131724] text-[#f8f4ec] safe-top safe-bottom">
      {/* 顶部标题与古风金元宝余额 */}
      <header className="shrink-0 border-b border-[#c68b2c]/45 bg-[#191f30] px-3.5 py-2 shadow">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <Sparkles className="h-4 w-4 shrink-0 text-[#fde047]" />
            <h2 className="font-title truncate text-base text-white">天命聚宝阁 · 寻宝招贤</h2>
          </div>

          <div className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-amber-400/65 bg-amber-950/75 px-2.5 py-1 text-sm font-extrabold text-[#fef08a] tabular-nums">
            <YuanbaoIcon className="h-4 w-4 shrink-0" />
            {yuanbao}
          </div>
        </div>
      </header>

      {/* 主体：紧凑保底条 + 4列/5列一屏开奖牌阵 */}
      <main className="mx-auto flex w-full max-w-4xl flex-1 min-h-0 flex-col gap-2.5 overflow-y-auto px-3 py-2.5">
        {/* 金色天命保底进度卡（单行紧凑） */}
        <section className="rounded-xl border border-[#c68b2c]/60 bg-gradient-to-r from-[#231d2c] via-[#2b201b] to-[#231d2c] px-3 py-2 shadow">
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
            <span className="text-[#fde68a]">★ 金色天命保底（十连必紫/金）</span>
            <span className="text-amber-300">
              还差 <strong>{toGoldPity}</strong> 抽必出金（{pity}/{GACHA_GOLD_PITY_THRESHOLD}）
            </span>
          </div>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-400 transition-all"
              style={{ width: `${pityPct}%` }}
            />
          </div>
        </section>

        {!unlocked ? (
          <section className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#c68b2c]/45 bg-[#192033]/80 p-6 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/50 bg-[#273147] text-[#fde047]">
              <Lock className="h-7 w-7" />
            </div>
            <h3 className="font-title mt-3 text-lg text-[#fdf6e3]">
              主角达到 Lv.{GACHA_UNLOCK_LEVEL} 开放天命抽奖
            </h3>
            <p className="mt-1.5 text-xs text-[#cbd5e1] tabular-nums">
              当前主角 Lv.{heroLevel}，先随主线历练升至 Lv.{GACHA_UNLOCK_LEVEL} 即可开启十连抽寻宝招贤！
            </p>
          </section>
        ) : results ? (
          /* 手机 4 列 / 桌面 5 列紧凑高质感开奖牌阵，十连 10 张卡一屏完整呈现 */
          <section key={pullKey} className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-extrabold text-[#fde047]">✨ 本次斩获（已自动入袋/入名册）</span>
              <span className="font-bold text-[#cbd5e1] tabular-nums">
                金 {results.filter((r) => r.rarity === 'legendary').length} · 紫{' '}
                {results.filter((r) => r.rarity === 'epic').length}
              </span>
            </div>

            <div
              className={`grid gap-1.5 ${
                results.length === 1
                  ? 'mx-auto max-w-[140px] grid-cols-1'
                  : 'grid-cols-4 sm:grid-cols-5 sm:gap-2'
              }`}
            >
              {results.map((item, idx) => {
                const isGold = item.rarity === 'legendary';
                const isPurple = item.rarity === 'epic';
                const tpl = item.templateId ? UNIT_TEMPLATES[item.templateId] : null;

                return (
                  <div
                    key={`${pullKey}_${idx}`}
                    className={`relative flex flex-col items-center justify-between rounded-xl border-2 px-1 py-1.5 text-center shadow-md ${
                      isGold
                        ? 'border-amber-300 bg-gradient-to-b from-[#543a10] via-[#36220a] to-[#1e150a] ring-1 ring-amber-300/60'
                        : isPurple
                          ? 'border-purple-400 bg-gradient-to-b from-[#361b4f] to-[#1c132b]'
                          : 'border-sky-500/45 bg-[#1a2438]'
                    }`}
                  >
                    <span
                      className={`self-start rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${
                        isGold
                          ? 'bg-amber-400 text-slate-950'
                          : isPurple
                            ? 'bg-purple-500 text-white'
                            : 'bg-sky-600 text-white'
                      }`}
                    >
                      {isGold ? '★金' : isPurple ? '紫' : '蓝'}
                    </span>

                    <div className="my-1 flex h-10 items-center justify-center sm:h-11">
                      {tpl ? (
                        <ChibiAvatar appearance={tpl.appearance} size={40} />
                      ) : (
                        <div
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
                            isGold
                              ? 'border-amber-300/70 bg-amber-400/20 text-[#fde047]'
                              : isPurple
                                ? 'border-purple-300/60 bg-purple-500/20 text-purple-200'
                                : 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                          }`}
                        >
                          <Gift className="h-4 w-4" />
                        </div>
                      )}
                    </div>

                    <div className="w-full space-y-0.5">
                      <div
                        className={`truncate text-[11px] font-extrabold leading-tight ${
                          isGold ? 'text-[#fde047]' : isPurple ? 'text-purple-100' : 'text-white'
                        }`}
                      >
                        {item.label}
                      </div>
                      {item.innateTraitId ? (
                        <div className="flex justify-center">
                          <InnateTraitBadge traitId={item.innateTraitId} compact />
                        </div>
                      ) : (
                        <div className="truncate text-[9px] font-semibold text-[#cbd5e1]">
                          {item.subLabel}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-[#c68b2c]/45 bg-[#192033]/80 p-5 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border-2 border-[#fde047]/70 bg-gradient-to-br from-[#b8332a] to-[#6b1510] text-[#fde047] shadow-xl">
              <Sparkles className="h-7 w-7" />
            </div>
            <h3 className="font-title mt-3 text-base text-[#fdf6e3]">
              天命聚宝 · 抽神装与天命名将
            </h3>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-[#cbd5e1]">
              奖池含金色天命名将（赵云/卧龙/周瑜/高顺）、金品毕业神装、紫品技能秘卷、洗髓丹与玄铁精石！
            </p>
          </section>
        )}
      </main>

      {/* 底部单手操作栏：返回 + 单抽 + 十连抽 */}
      <footer className="shrink-0 border-t border-[#c68b2c]/40 bg-[#181e2e] px-3 py-2 shadow-2xl">
        <div className="mx-auto flex max-w-4xl items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#3a455c] bg-[#242d42] px-3 py-2.5 text-xs font-extrabold text-[#e2e8f0] active:scale-95 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            返回
          </button>

          <button
            type="button"
            disabled={!unlocked || yuanbao < GACHA_SINGLE_COST}
            onClick={() => handlePull(1)}
            className="flex flex-1 flex-col items-center justify-center rounded-xl border border-sky-400/60 bg-[#1d3150] px-2 py-1.5 text-white shadow active:scale-[0.98] disabled:opacity-40"
          >
            <span className="text-xs font-extrabold sm:text-sm">单抽 1 次</span>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#fef08a] tabular-nums">
              <YuanbaoIcon className="h-3.5 w-3.5" />
              {GACHA_SINGLE_COST} 元宝
            </span>
          </button>

          <button
            type="button"
            disabled={!unlocked || yuanbao < GACHA_TEN_COST}
            onClick={() => handlePull(10)}
            className="flex flex-[1.35] flex-col items-center justify-center rounded-xl border-2 border-[#fde047] bg-gradient-to-r from-[#b8332a] via-[#a32920] to-[#c68b2c] px-2 py-1.5 text-white shadow-lg active:scale-[0.98] disabled:opacity-40"
          >
            <span className="text-xs font-extrabold sm:text-sm">★ 十连抽（必出紫/金）</span>
            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#fef08a] tabular-nums">
              <YuanbaoIcon className="h-3.5 w-3.5" />
              {GACHA_TEN_COST} 元宝（9折）
            </span>
          </button>
        </div>
      </footer>
    </div>
  );
}
