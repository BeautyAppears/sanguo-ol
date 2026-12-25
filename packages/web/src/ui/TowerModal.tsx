import { getTowerFloorDef, ITEMS, UNIT_TEMPLATES } from '@sanguo/core';
import { ArrowLeft, Flame, Gift, Repeat, ShieldAlert, Swords, Trophy } from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

interface TowerPageProps {
  onBack: () => void;
}

/**
 * 全屏独立子页面版「过关斩将 · 爬塔试炼」：
 * 底部固定单手【← 返回出征】+【挑战第 N 层！】，无远距离右上角小 X。
 */
export function TowerPage({ onBack }: TowerPageProps) {
  const { gameState, startTowerBattle } = useGameStore();
  const highest = gameState?.tower?.highestFloor ?? 0;
  const claimed = gameState?.tower?.claimedMilestones ?? [];
  const nextFloor = highest + 1;
  const [selectedFloor, setSelectedFloor] = useState<number>(nextFloor);

  if (!gameState) return null;

  const targetFloor = Math.min(nextFloor, Math.max(1, selectedFloor));
  const floorDef = getTowerFloorDef(targetFloor);
  const nextMilestone = Math.ceil(nextFloor / 5) * 5;
  const milestoneDef = getTowerFloorDef(nextMilestone);

  const uniqueEnemies = Array.from(new Set(floorDef.enemies.map((e) => e.templateId))).map(
    (id) => UNIT_TEMPLATES[id],
  );

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#efe6d2] text-[#1e1915] safe-top safe-bottom">
      {/* 顶部标题栏 */}
      <header className="shrink-0 border-b border-[#3a4254] bg-[#171d29] px-4 py-3 text-[#fdf6e3] shadow">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-[#fde047]" />
            <h2 className="font-title text-lg text-white">过关斩将 · 无尽试炼塔</h2>
          </div>
          <p className="mt-0.5 text-xs text-[#cbd5e1] tabular-nums">
            历史最高：第 {highest} 层 · 每 5 层首通必得稀缺【洗髓丹】与【武学残页】！
          </p>
        </div>
      </header>

      {/* 主内容区 */}
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 overflow-y-auto px-3.5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dfd0b3] bg-[#fcf8ee] px-3.5 py-2.5 shadow-sm">
          <span className="text-xs font-bold text-[#5c4f41]">选择挑战层数：</span>
          <div className="flex items-center gap-1.5 tabular-nums">
            <button
              type="button"
              disabled={targetFloor <= 1}
              onClick={() => setSelectedFloor(Math.max(1, targetFloor - 1))}
              className="rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-3 py-1.5 text-xs font-bold disabled:opacity-40"
            >
              -1层
            </button>
            <span className="min-w-[72px] text-center text-sm font-extrabold text-[#b8332a]">
              第 {targetFloor} 层
            </span>
            <button
              type="button"
              disabled={targetFloor >= nextFloor}
              onClick={() => setSelectedFloor(Math.min(nextFloor, targetFloor + 1))}
              className="rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-3 py-1.5 text-xs font-bold disabled:opacity-40"
            >
              +1层
            </button>
            {targetFloor !== nextFloor && (
              <button
                type="button"
                onClick={() => setSelectedFloor(nextFloor)}
                className="rounded-lg bg-[#2a6f4e] px-2.5 py-1.5 text-xs font-bold text-white"
              >
                最高层
              </button>
            )}
          </div>
        </div>

        <div
          className={`rounded-2xl border-2 p-4 shadow-sm ${
            floorDef.isBossFloor
              ? 'border-[#b8332a]/70 bg-gradient-to-br from-[#fff9f4] to-[#f8eadc]'
              : 'border-[#d8c8a8] bg-[#fcf8ee]'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {floorDef.isBossFloor && <Flame className="h-4 w-4 text-[#b8332a]" />}
              <h3 className="font-title text-base text-[#1e1915]">{floorDef.title}</h3>
            </div>
            <span className="text-xs font-bold text-[#7a542e] tabular-nums">
              敌方 Lv.{floorDef.recommendedLevel} · 赏 {floorDef.rewardGold}铜 / {floorDef.rewardExp}经
            </span>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {uniqueEnemies.map((tpl) => (
              <div
                key={tpl.id}
                className="flex items-center gap-1.5 rounded-xl border border-[#dfd0b3] bg-white px-2.5 py-1.5"
              >
                <ChibiAvatar appearance={tpl.appearance} size={32} />
                <span className="text-xs font-bold text-[#1e1915]">{tpl.name}</span>
              </div>
            ))}
          </div>

          {floorDef.milestoneItems && (
            <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs font-bold text-amber-900">
              <div className="flex items-center gap-1">
                <Gift className="h-3.5 w-3.5 text-amber-600" />
                <span>
                  第 {floorDef.floor} 层首通里程碑
                  {claimed.includes(floorDef.floor) ? '（已领取）' : '（未领取）'}：
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {floorDef.milestoneItems.map((it) => (
                  <span
                    key={it.itemId}
                    className="rounded bg-white px-2 py-0.5 text-xs text-[#783f04] shadow-sm tabular-nums"
                  >
                    {ITEMS[it.itemId]?.name ?? it.itemId} ×{it.quantity}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {!floorDef.isBossFloor && milestoneDef.milestoneItems && (
          <div className="flex items-start gap-2 rounded-xl border border-[#e3c999] bg-[#fdf4df] px-3.5 py-2.5 text-xs text-[#5c3d15]">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#c68b2c]" />
            <span>
              <strong>第 {nextMilestone} 层 BOSS 里程碑预告：</strong>
              首通即赠{' '}
              {milestoneDef.milestoneItems
                .map((it) => `${ITEMS[it.itemId]?.name}×${it.quantity}`)
                .join('、')}
              ！（提示：挑战前请先在【驿馆】免费休整至满状态）
            </span>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-xl border border-emerald-300/80 bg-emerald-50/85 px-3.5 py-2.5 text-xs text-emerald-950">
          <Repeat className="mt-0.5 h-4 w-4 shrink-0 text-[#2a6f4e]" />
          <span>
            <strong>自动连爬：</strong>
            从第 {targetFloor} 层起自动释放绝技与打断大招，胜后无缝攀登下一层；遇到战败、随从重伤（1血）或手动点【停止】时将自动停爬并汇总全部战利品。
          </span>
        </div>
      </main>

      {/* 底部单手固定操作栏 */}
      <footer className="shrink-0 border-t border-[#d8c8a8] bg-[#fcf8ee] px-3.5 py-3 shadow-lg">
        <div className="mx-auto flex max-w-4xl gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-3 py-3 text-sm font-bold text-[#3d3227] active:scale-95"
          >
            <ArrowLeft className="h-4 w-4" />
            返回
          </button>
          <button
            type="button"
            onClick={() => startTowerBattle(targetFloor)}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#b8332a] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-[0.98]"
          >
            <Swords className="h-4 w-4 shrink-0" />
            <span>挑战第{targetFloor}层</span>
          </button>
          <button
            type="button"
            onClick={() => startTowerBattle(targetFloor, { autoClimb: true })}
            className="flex flex-1 items-center justify-center gap-1 rounded-xl bg-[#2a6f4e] px-2 py-3 text-sm font-extrabold text-white shadow active:scale-[0.98]"
          >
            <Repeat className="h-4 w-4 shrink-0" />
            <span>自动连爬</span>
          </button>
        </div>
      </footer>
    </div>
  );
}
