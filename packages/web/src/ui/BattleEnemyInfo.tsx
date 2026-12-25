import { getSkillDef, type BattleUnit, type SkillTargetType } from '@sanguo/core';
import { ChevronDown, X } from 'lucide-react';
import { FactionBadge, STATUS_DISPLAY } from '../components/FactionBadge.js';
import { targetName } from './BattleTargets.js';

const scopes: Record<SkillTargetType, string> = {
  single_enemy: '单攻',
  all_enemies: '群攻',
  single_ally: '单体辅助',
  all_allies: '群体辅助',
  self: '自身',
};

export function BattleEnemyInfo({ enemy, onClose }: { enemy: BattleUnit; onClose: () => void }) {
  const charge = enemy.charging;
  const statuses = enemy.statuses.filter((s) => s.remainingTurns > 0);
  const skills = [...enemy.skillIds, ...(enemy.bossChargeSkills ?? []).map((move) => move.skillId)];
  return (
    <aside
      aria-label="敌情"
      className="absolute inset-x-2 top-2 z-20 mx-auto flex max-h-[calc(100%-1rem)] w-[calc(100%-1rem)] max-w-sm flex-col overflow-hidden rounded-xl border-2 border-[#c68b2c]/80 bg-[#101623]/96 text-xs shadow-2xl backdrop-blur"
    >
      <div className="flex shrink-0 items-center gap-1.5 border-b border-[#3a455c] bg-[#242434] pl-2.5">
        <FactionBadge faction={enemy.faction} />
        <strong className="flex-1 text-[#f4d58d]">{targetName(enemy)}</strong>
        <button type="button" aria-label="收起敌情" onClick={onClose} className="shrink-0 p-2.5">
          <X className="size-4" />
        </button>
      </div>
      <div className="space-y-2 overflow-y-auto overscroll-contain p-2.5 tabular-nums">
        <div className="space-y-1">
          <div className="flex flex-wrap justify-between gap-1 text-slate-300">
            <span>Lv.{enemy.level} · {enemy.title}</span>
            <span className={enemy.capturable ? 'text-emerald-300' : 'text-slate-400'}>
              {enemy.capturable && !enemy.isBoss ? '可招降' : '不可招降'}
            </span>
          </div>
          <div className="flex flex-wrap justify-between gap-x-2 font-bold">
            <span className="text-rose-300">生命 {enemy.hp}/{enemy.maxHp}</span>
            <span className="text-sky-300">真气 {enemy.mp}/{enemy.maxMp}</span>
          </div>
          <div className="flex flex-wrap justify-between gap-x-2">
            <span>攻击 {enemy.atk}</span>
            <span>防御 {enemy.def}</span>
            <span>速度 {enemy.spd}</span>
          </div>
          <div className="flex flex-wrap gap-1">
            {statuses.map((s) => (
              <span key={s.type} className={`rounded px-1 py-0.5 text-[11px] font-bold ${STATUS_DISPLAY[s.type].cls}`}>
                {STATUS_DISPLAY[s.type].name}{s.value ? ` ${s.value}` : ''} · {s.remainingTurns}回合
              </span>
            ))}
            {enemy.controlResilience > 0 && (
              <span className="text-amber-300">控制韧性 · {charge ? '打断概率降低' : '免疫连续控制'}</span>
            )}
          </div>
        </div>
        {charge && (
          <div className="rounded-lg border border-rose-400/40 bg-rose-950/80 p-2 leading-relaxed">
            <strong className="text-rose-200">{charge.name} · 蓄力剩 {charge.remainingTurns} 回合</strong>
            <p>可打断：{charge.interruptibleBy.map((s) => STATUS_DISPLAY[s].name).join('、')}</p>
          </div>
        )}
        <div className="divide-y divide-slate-700">
          <div className="pb-1 text-[11px] text-[#f4d58d]">敌方技能 · 点按查阅</div>
          {skills.map((id) => {
            const skill = getSkillDef(id);
            const move = enemy.bossChargeSkills?.find((m) => m.skillId === id);
            const cd = enemy.cooldowns[id] ?? 0;
            return (
              <details key={id} className="group">
                <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-1 py-1.5">
                  <span className="flex flex-wrap items-center gap-x-1.5">
                    <strong>{move?.name ?? skill.name}</strong>
                    {move ? (
                      <span className="text-[11px] text-rose-300">
                        {move.chargeKind === 'magic' ? '法术' : '物理'} · 蓄力{move.chargeTurns}回合
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-400">{scopes[skill.targetType]} · {skill.mpCost}气</span>
                    )}
                    {cd > 0 && <span className="text-amber-300">冷却 {cd} 回合</span>}
                    {enemy.mp < skill.mpCost && <span className="text-amber-300">真气不足</span>}
                  </span>
                  <ChevronDown className="size-3.5 shrink-0 text-slate-400 group-open:rotate-180" />
                </summary>
                <p className="pb-2 leading-relaxed text-slate-300">{skill.description}</p>
              </details>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
