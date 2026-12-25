import { getInnateTraitDef, type Faction, type QualityTier, type StatusType } from '@sanguo/core';
import { Sparkles } from 'lucide-react';

export const FACTION_STYLE: Record<
  Faction,
  { label: string; fullName: string; cls: string; borderLeftCls: string; pillActiveCls: string; textCls: string }
> = {
  wei: {
    label: '魏',
    fullName: '魏国',
    cls: 'bg-[#1d4e89] text-white',
    borderLeftCls: 'border-l-[#1d4e89]',
    pillActiveCls: 'border-[#1d4e89] bg-[#1d4e89] text-white',
    textCls: 'text-[#1d4e89]',
  },
  shu: {
    label: '蜀',
    fullName: '蜀汉',
    cls: 'bg-[#2a6f4e] text-white',
    borderLeftCls: 'border-l-[#2a6f4e]',
    pillActiveCls: 'border-[#2a6f4e] bg-[#2a6f4e] text-white',
    textCls: 'text-[#2a6f4e]',
  },
  wu: {
    label: '吴',
    fullName: '东吴',
    cls: 'bg-[#b8332a] text-white',
    borderLeftCls: 'border-l-[#b8332a]',
    pillActiveCls: 'border-[#b8332a] bg-[#b8332a] text-white',
    textCls: 'text-[#b8332a]',
  },
  qun: {
    label: '群',
    fullName: '群雄',
    cls: 'bg-[#6b3fa0] text-white',
    borderLeftCls: 'border-l-[#6b3fa0]',
    pillActiveCls: 'border-[#6b3fa0] bg-[#6b3fa0] text-white',
    textCls: 'text-[#6b3fa0]',
  },
};

export function FactionBadge({
  faction,
  compact = false,
}: {
  faction: Faction;
  compact?: boolean;
}) {
  const meta = FACTION_STYLE[faction];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded font-bold leading-none ${
        compact ? 'px-1 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-xs'
      } ${meta.cls}`}
    >
      {meta.label}
    </span>
  );
}

/** 五档角色与装备品质高对比度配色（白/绿/蓝/紫/金） */
export const QUALITY_STYLE: Record<
  QualityTier,
  { name: string; badgeCls: string; ringCls: string; textCls: string }
> = {
  common: {
    name: '凡品',
    badgeCls: 'bg-stone-200 text-stone-800 border border-stone-400',
    ringCls: 'border-stone-400 bg-white',
    textCls: 'text-stone-700',
  },
  fine: {
    name: '良品',
    badgeCls: 'bg-emerald-600 text-white',
    ringCls: 'border-emerald-500 bg-emerald-50/40',
    textCls: 'text-emerald-700',
  },
  rare: {
    name: '名将',
    badgeCls: 'bg-blue-600 text-white',
    ringCls: 'border-blue-500 bg-blue-50/40',
    textCls: 'text-blue-700',
  },
  epic: {
    name: '无双',
    badgeCls: 'bg-purple-600 text-white',
    ringCls: 'border-purple-500 bg-purple-50/50',
    textCls: 'text-purple-700',
  },
  legendary: {
    name: '神品',
    badgeCls: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950',
    ringCls: 'border-amber-500 bg-amber-50/60 ring-2 ring-amber-400/40',
    textCls: 'text-amber-700',
  },
};

export function QualityBadge({ quality }: { quality?: QualityTier }) {
  const meta = QUALITY_STYLE[quality ?? 'common'] ?? QUALITY_STYLE.common;
  return (
    <span
      className={`inline-flex items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-extrabold leading-none ${meta.badgeCls}`}
    >
      {meta.name}
    </span>
  );
}

export const STATUS_DISPLAY: Record<StatusType, { name: string; cls: string }> = {
  stun: { name: '眩晕', cls: 'bg-amber-500 text-slate-950' },
  silence: { name: '沉默', cls: 'bg-blue-600 text-white' },
  imprison: { name: '画地成牢', cls: 'bg-purple-600 text-white' },
  burn: { name: '灼烧', cls: 'bg-orange-600 text-white' },
  defenseDown: { name: '破防', cls: 'bg-rose-600 text-white' },
  attackUp: { name: '鼓舞', cls: 'bg-yellow-500 text-slate-950' },
  shield: { name: '护盾', cls: 'bg-sky-500 text-slate-950' },
};

/** 野外招降先天特性高辨识度徽章（珍品蓝 / 奇才紫 / 天命鎏金） */
export function InnateTraitBadge({
  traitId,
  compact = false,
}: {
  traitId?: string | null;
  compact?: boolean;
}) {
  const trait = getInnateTraitDef(traitId);
  if (!trait) return null;
  const cls =
    trait.rarity === 'legendary'
      ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 text-slate-950 ring-1 ring-amber-300'
      : trait.rarity === 'epic'
        ? 'bg-purple-600 text-white'
        : 'bg-sky-600 text-white';

  return (
    <span
      title={`${trait.name}：${trait.summary}`}
      className={`inline-flex shrink-0 items-center gap-0.5 rounded font-extrabold leading-none ${
        compact ? 'px-1 py-0.5 text-[9px]' : 'px-1.5 py-0.5 text-[11px]'
      } ${cls}`}
    >
      {trait.rarity === 'legendary' && <Sparkles className={compact ? 'h-2.5 w-2.5' : 'h-3 w-3'} />}
      {trait.name}
    </span>
  );
}
