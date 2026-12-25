import { getBattleItemEffect, type BattleUnit, type ItemDef, type SkillDef } from '@sanguo/core';
import { CheckCircle2, ChevronLeft } from 'lucide-react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';

export type TargetAction =
  | { type: 'skill'; skill: SkillDef }
  | { type: 'item'; item: ItemDef };

export function targetName(unit: BattleUnit) {
  return unit.isHero ? `主角·${unit.name}` : `${unit.slotIndex + 1}号·${unit.name}`;
}

export function targetIssue(action: TargetAction, unit: BattleUnit) {
  if (action.type === 'item') return getBattleItemEffect(action.item, unit).reason;
  const enemy = action.skill.targetType === 'single_enemy';
  if (enemy !== (unit.side === 'enemy')) return enemy ? '请选择敌人' : '请选择友军';
  if (!unit.alive) return '需先复活';
}

/** 按正在蓄力的招式判断，物理冲锋等附带控制的技能也可以破招。 */
export function controlHint(skill: SkillDef, target: BattleUnit) {
  const control = skill.effects?.find((e) => ['stun', 'silence', 'imprison'].includes(e.status));
  if (!control) return;
  if (target.charging) {
    if (!target.charging.interruptibleBy.includes(control.status)) return '无法打断此招';
    return target.controlResilience > 0 ? '可打断 · 有韧性' : '可打断蓄力';
  }
  if (target.isBoss && target.controlResilience > 0) return '韧性中 · 免疫控制';
}

function recoveryText(item: ItemDef, target: BattleUnit) {
  const { healHp, healMp } = getBattleItemEffect(item, target);
  return [
    item.revive && '复活',
    healHp && `生命 +${healHp}`,
    healMp && `真气 +${healMp}`,
  ].filter(Boolean).join(' · ');
}

interface TargetListProps {
  units: BattleUnit[];
  actor: BattleUnit;
  selected?: BattleUnit;
  onSelect: (unit: BattleUnit) => void;
  action?: TargetAction;
  disabled?: boolean;
}

export function TargetList({ units, actor, selected, action, onSelect, disabled }: TargetListProps) {
  return (
    <div className="grid grid-cols-2 gap-1.5 @min-[600px]:grid-cols-4">
      {units.map((unit) => {
        const enemy = unit.side === 'enemy';
        const issue = action && targetIssue(action, unit);
        const picked = !issue && selected?.uid === unit.uid;
        const hint = action?.type === 'skill' && enemy && controlHint(action.skill, unit);
        return (
          <button
            key={unit.uid}
            type="button"
            disabled={disabled || Boolean(issue)}
            aria-pressed={picked}
            onClick={() => onSelect(unit)}
            className={`flex min-w-0 items-center gap-1 rounded-xl border px-1.5 py-2 text-left text-xs tabular-nums disabled:opacity-55 battle-short:py-1 ${
              picked
                ? enemy
                  ? 'border-rose-400 bg-rose-950/80'
                  : 'border-emerald-400 bg-emerald-950/90'
                : 'border-[#3a455c] bg-[#121826]'
            }`}
          >
            <span aria-hidden="true" className="hidden @min-[346px]:block">
              <ChibiAvatar appearance={unit.appearance} size={32} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 font-bold">
                <span className={`shrink-0 ${unit.isHero ? 'text-[#f4d58d]' : 'text-slate-400'}`}>
                  {unit.isHero ? '主角' : `${unit.slotIndex + 1}号`}
                </span>
                <span className="truncate">{unit.name}</span>
                {unit.uid === actor.uid && <span className="shrink-0 text-sky-300">自己</span>}
                {picked && (
                  <CheckCircle2 className={`ml-auto size-3.5 shrink-0 ${enemy ? 'text-rose-300' : 'text-emerald-300'}`} />
                )}
              </span>
              <span className={`mt-0.5 block ${enemy ? 'text-rose-300' : 'text-emerald-300'}`}>
                {unit.alive ? `生命 ${unit.hp}/${unit.maxHp}` : '已阵亡'}
              </span>
              <span className={`block text-[11px] ${issue || hint ? 'text-amber-200' : 'text-sky-300'}`}>
                {issue || hint || (unit.charging ? `蓄力：${unit.charging.name}` : `真气 ${unit.mp}/${unit.maxMp}`)}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

interface TargetPickerProps extends TargetListProps {
  action: TargetAction;
  onCancel: () => void;
  onConfirm: () => void;
}

export function TargetPicker({ onCancel, onConfirm, ...list }: TargetPickerProps) {
  const { action, actor, selected } = list;
  const def = action.type === 'skill' ? action.skill : action.item;
  const enemy = action.type === 'skill' && action.skill.targetType === 'single_enemy';
  const prompt = enemy ? '选择敌人' : action.type === 'item' && action.item.revive ? '选择阵亡队友' : '选择友军';
  const preview = selected && action.type === 'item' && recoveryText(action.item, selected);
  return (
    <>
      <div className="flex items-center justify-between gap-2 text-sm font-bold">
        <span className="min-w-0 truncate">
          {actor.name} <span className="text-[#f4d58d]">· {def.name}</span>
          {action.type === 'skill' && action.skill.mpCost > 0 && (
            <span className="ml-2 text-xs text-sky-300">{action.skill.mpCost} 气</span>
          )}
        </span>
        <span className={`shrink-0 text-xs ${enemy ? 'text-rose-300' : 'text-emerald-300'}`}>
          {prompt} · 可点战场
        </span>
      </div>
      <p className="text-xs leading-relaxed text-slate-300 battle-short:leading-4">{def.description}</p>
      <TargetList {...list} />
      <div className="sticky bottom-0 flex gap-2 bg-[#18202f] pt-1">
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center rounded-xl border border-slate-600 px-3 py-2 text-sm font-bold"
        >
          <ChevronLeft className="size-4" />取消
        </button>
        <button
          type="button"
          disabled={!selected}
          onClick={onConfirm}
          className={`min-h-11 min-w-0 flex-1 rounded-xl px-2 py-1 text-sm font-bold text-white disabled:bg-slate-700 disabled:text-slate-300 battle-short:text-xs ${
            enemy ? 'bg-[#b8332a]' : 'bg-[#237556]'
          }`}
        >
          <span className="block">
            {selected
              ? `对 ${targetName(selected)} ${action.type === 'item' ? '使用' : '施放'} ${def.name}`
              : `请先${prompt}`}
          </span>
          {preview && <span className="block text-xs font-medium text-emerald-100">{preview}</span>}
        </button>
      </div>
    </>
  );
}
