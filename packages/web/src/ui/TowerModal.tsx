import { getTowerFloorDef, ITEMS, UNIT_TEMPLATES } from '@sanguo/core';
import { Flame, Gift, ShieldAlert, Swords, Trophy, X } from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { useGameStore } from '../stores/useGameStore.js';

interface TowerModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * 「过关斩将 · 爬塔试炼」独立浮窗（基于通用战斗底座 mode: 'tower'）：
 * 检验玩家无双被动 + 神品4绝技 + 控制断大构筑，每 5 层首通必产稀缺洗髓丹与武学残页！
 */
export function TowerModal({ open, onClose }: TowerModalProps) {
  const { gameState, startTowerBattle } = useGameStore();
  const highest = gameState?.tower?.highestFloor ?? 0;
  const claimed = gameState?.tower?.claimedMilestones ?? [];
  const nextFloor = highest + 1;
  const [selectedFloor, setSelectedFloor] = useState<number>(nextFloor);

  if (!open || !gameState) return null;

  const targetFloor = Math.min(nextFloor, Math.max(1, selectedFloor));
  const floorDef = getTowerFloorDef(targetFloor);
  const nextMilestone = Math.ceil(nextFloor / 5) * 5;
  const milestoneDef = getTowerFloorDef(nextMilestone);

  const uniqueEnemies = Array.from(new Set(floorDef.enemies.map((e) => e.templateId))).map(
    (id) => UNIT_TEMPLATES[id],
  );

  const handleLaunch = () => {
    onClose();
    startTowerBattle(targetFloor);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-2 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 顶栏（右上角独立绝对定位 X） */}
        <div className="relative shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-4 py-3 text-[#fdf6e3]">
          <button
            type="button"
            aria-label="关闭过关斩将"
            onClick={onClose}
            className="absolute right-2.5 top-2.5 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="flex items-center gap-2 pr-10">
            <Trophy className="h-5 w-5 text-[#fde047]" />
            <h2 className="font-title text-lg text-white">过关斩将 · 无尽试炼塔</h2>
          </div>
          <p className="mt-0.5 pr-10 text-xs text-[#d6cbb7] tabular-nums">
            历史最高：第 {highest} 层 · 每 5 层首通必得稀缺【洗髓丹】与【武学残页】！
          </p>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {/* 快捷层数切换（默认最高待挑战层，也可重刷已破楼层） */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#dfd0b3] bg-white px-3 py-2">
            <span className="text-xs font-bold text-[#5c4f41]">选择挑战层数：</span>
            <div className="flex items-center gap-1.5 tabular-nums">
              <button
                type="button"
                disabled={targetFloor <= 1}
                onClick={() => setSelectedFloor(Math.max(1, targetFloor - 1))}
                className="rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-2.5 py-1 text-xs font-bold disabled:opacity-40"
              >
                -1层
              </button>
              <span className="min-w-[68px] text-center text-sm font-extrabold text-[#b8332a]">
                第 {targetFloor} 层
              </span>
              <button
                type="button"
                disabled={targetFloor >= nextFloor}
                onClick={() => setSelectedFloor(Math.min(nextFloor, targetFloor + 1))}
                className="rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-2.5 py-1 text-xs font-bold disabled:opacity-40"
              >
                +1层
              </button>
              {targetFloor !== nextFloor && (
                <button
                  type="button"
                  onClick={() => setSelectedFloor(nextFloor)}
                  className="rounded-lg bg-[#2a6f4e] px-2 py-1 text-[11px] font-bold text-white"
                >
                  最高层
                </button>
              )}
            </div>
          </div>

          {/* 当层守关敌阵与奖励 */}
          <div
            className={`rounded-2xl border-2 p-3.5 ${
              floorDef.isBossFloor
                ? 'border-[#b8332a]/70 bg-gradient-to-br from-[#fff9f4] to-[#f8eadc]'
                : 'border-[#d8c8a8] bg-white'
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

            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {uniqueEnemies.map((tpl) => (
                <div
                  key={tpl.id}
                  className="flex items-center gap-1 rounded-lg border border-[#dfd0b3] bg-[#fcf8ee] px-2 py-1"
                >
                  <ChibiAvatar appearance={tpl.appearance} size={28} />
                  <span className="text-xs font-bold text-[#1e1915]">{tpl.name}</span>
                </div>
              ))}
            </div>

            {floorDef.milestoneItems && (
              <div className="mt-2.5 rounded-xl bg-amber-50 p-2.5 text-xs font-bold text-amber-900">
                <div className="flex items-center gap-1">
                  <Gift className="h-3.5 w-3.5 text-amber-600" />
                  <span>
                    第 {floorDef.floor} 层首通里程碑
                    {claimed.includes(floorDef.floor) ? '（已领取）' : '（未领取）'}：
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {floorDef.milestoneItems.map((it) => (
                    <span
                      key={it.itemId}
                      className="rounded bg-white px-2 py-0.5 text-[11px] text-[#783f04] shadow-sm tabular-nums"
                    >
                      {ITEMS[it.itemId]?.name ?? it.itemId} ×{it.quantity}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* 下一里程碑预告 */}
          {!floorDef.isBossFloor && milestoneDef.milestoneItems && (
            <div className="flex items-start gap-2 rounded-xl border border-[#e3c999] bg-[#fdf4df] px-3 py-2 text-xs text-[#5c3d15]">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#c68b2c]" />
              <span>
                <strong>第 {nextMilestone} 层 BOSS 里程碑预告：</strong>
                首通即赠{' '}
                {milestoneDef.milestoneItems
                  .map((it) => `${ITEMS[it.itemId]?.name}×${it.quantity}`)
                  .join('、')}
                ！
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleLaunch}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b8332a] py-3 text-sm font-extrabold text-white shadow active:scale-[0.98]"
          >
            <Swords className="h-4 w-4" />
            满血迎战 · 挑战第 {targetFloor} 层！
          </button>
        </div>
      </div>
    </div>
  );
}
