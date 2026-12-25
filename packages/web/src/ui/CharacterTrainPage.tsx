import {
  AFFIX_UNLOCK_ENHANCE_LEVEL,
  computeUnitStatsInGame,
  EQUIP_SLOTS,
  getEffectiveSkillDef,
  getEquipAffixDef,
  getInnateTraitDef,
  getInnateTraitRarityRank,
  getLockedSignatureSkills,
  getMasteryApexNote,
  getMaxActiveSkillSlots,
  getQualityMeta,
  getSkillMasteryMeta,
  getSlotEnhanceCost,
  getStarStatMultiplier,
  getUnitPassiveTalent,
  getUnitSkillMastery,
  isEquipmentItem,
  isPassiveTalentUnlocked,
  ITEMS,
  MAX_SLOT_ENHANCE_LEVEL,
  MAX_UNIT_STAR,
  SKILLS,
  type EquipSlot,
  type SkillMasteryTier,
} from '@sanguo/core';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Hammer,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Star,
  Wand2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import {
  FactionBadge,
  InnateTraitBadge,
  QUALITY_STYLE,
  QualityBadge,
} from '../components/FactionBadge.js';
import { YuanbaoIcon } from '../components/YuanbaoIcon.js';
import { scoreEquipmentItem, useGameStore } from '../stores/useGameStore.js';

type TrainTab = 'equip' | 'refine' | 'star' | 'skills';

const STAT_KEYS = ['maxHp', 'maxMp', 'atk', 'def', 'spd'] as const;

const STAT_LABEL: Record<string, string> = {
  maxHp: '生',
  maxMp: '气',
  atk: '攻',
  def: '防',
  spd: '速',
};

function formatStatBonus(bonus?: Partial<Record<string, number>>): string {
  if (!bonus) return '';
  return Object.entries(bonus)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${STAT_LABEL[k] ?? k}+${v}`)
    .join(' ');
}

/** 计算候选装备相对角色当前同槽位已穿装备的各维属性差值，用于红绿对比标签 */
function computeStatDeltas(
  candidateBonus?: Partial<Record<string, number>>,
  currentBonus?: Partial<Record<string, number>>,
): Array<{ key: string; label: string; delta: number }> {
  const result: Array<{ key: string; label: string; delta: number }> = [];
  for (const key of STAT_KEYS) {
    const nextVal = candidateBonus?.[key] ?? 0;
    const prevVal = currentBonus?.[key] ?? 0;
    const delta = nextVal - prevVal;
    if (delta !== 0) {
      result.push({ key, label: STAT_LABEL[key] ?? key, delta });
    }
  }
  return result;
}

interface CharacterTrainPageProps {
  onBack: () => void;
  backLabel?: string;
}

/**
 * 全屏独立子页面版「角色培养页」：
 * - 五槽装备采用经典【左列 5 固定槽位 · 右列独立滚动背包】双列同屏联动，点槽位秒筛、点装备秒穿；
 * - 底部固定单手操控栏（← 返回主城/驿馆 / ‹ 上一位 / 下一位 ›），零右上角远距离 X。
 */
export function CharacterTrainPage({ onBack, backLabel = '返回驿馆' }: CharacterTrainPageProps) {
  const {
    gameState,
    trainUnitUid,
    openSubPage,
    doEquipItem,
    doAutoEquipUnit,
    doUnequipSlot,
    doRefineQuality,
    doRollUnitTraitPreview,
    doConfirmUnitTrait,
    doEnhanceEquipSlot,
    doRollSlotAffixPreview,
    doConfirmSlotAffix,
    doFuseDuplicateUnit,
    doLearnSkillBook,
    doStudySkill,
    doBreakthroughSkill,
  } = useGameStore();

  const [trainTab, setTrainTab] = useState<TrainTab>('equip');
  const [activeSlot, setActiveSlot] = useState<EquipSlot | 'all'>('weapon');
  const [pendingBookId, setPendingBookId] = useState<string | null>(null);
  const [pendingTraitId, setPendingTraitId] = useState<string | null>(null);
  const [pendingAffix, setPendingAffix] = useState<{ slot: EquipSlot; affixId: string } | null>(
    null,
  );

  useEffect(() => {
    setPendingBookId(null);
    setPendingTraitId(null);
    setPendingAffix(null);
  }, [trainUnitUid]);

  if (!gameState) return null;

  const sortedRoster = [...gameState.roster].sort((a, b) => {
    const idxA = gameState.partyIds.indexOf(a.uid);
    const idxB = gameState.partyIds.indexOf(b.uid);
    if (idxA >= 0 && idxB >= 0) return idxA - idxB;
    if (idxA >= 0) return -1;
    if (idxB >= 0) return 1;
    return 0;
  });

  const currentIdx = Math.max(
    0,
    sortedRoster.findIndex((u) => u.uid === trainUnitUid),
  );
  const unit = sortedRoster[currentIdx] ?? sortedRoster[0];
  if (!unit) return null;

  const stats = computeUnitStatsInGame(gameState, unit);
  const qualityMeta = getQualityMeta(unit.quality);
  const nextQualityMeta = qualityMeta.next ? getQualityMeta(qualityMeta.next) : null;
  const ownedPills = gameState.inventory.xi_sui_dan ?? 0;
  const ownedPages = gameState.inventory.wu_xue_can_ye ?? 0;
  const ownedStones = gameState.inventory.xuan_tie_shi ?? 0;
  const ownedYuanbao = gameState.yuanbao ?? 0;
  const lockedSkills = getLockedSignatureSkills(unit);
  const star = unit.star ?? 0;
  const starMul = getStarStatMultiplier(star);
  const duplicateFodders = unit.isHero
    ? []
    : gameState.roster.filter(
        (u) =>
          u.uid !== unit.uid &&
          !u.isHero &&
          u.templateId === unit.templateId &&
          !gameState.partyIds.includes(u.uid),
      );

  const equippableItems = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && isEquipmentItem(e.item));

  const visibleEquipItems =
    activeSlot === 'all'
      ? equippableItems
      : equippableItems.filter((e) => e.item.equipSlot === activeSlot);

  const skillBooks = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && e.item.category === 'skill_book');

  const stepUnit = (delta: number) => {
    if (sortedRoster.length <= 1) return;
    const nextIdx = (currentIdx + delta + sortedRoster.length) % sortedRoster.length;
    setPendingBookId(null);
    openSubPage('train', sortedRoster[nextIdx].uid);
  };

  const talent = getUnitPassiveTalent(unit.templateId, unit.heroClassId);
  const talentActive = isPassiveTalentUnlocked(unit.quality);
  const maxSlots = getMaxActiveSkillSlots(unit.quality);

  // 四个培养页签的变强红点提示
  const hasBetterEquip = EQUIP_SLOTS.some(({ slot }) => {
    const curScore = scoreEquipmentItem(unit.equipment?.[slot]);
    return equippableItems.some(
      ({ item }) => item.equipSlot === slot && scoreEquipmentItem(item.id) > curScore,
    );
  });
  const canRefineNow = Boolean(nextQualityMeta && ownedPills >= qualityMeta.pillCost);
  const canStarUpNow = !unit.isHero && duplicateFodders.length > 0 && star < MAX_UNIT_STAR;
  const canBreakthroughSkill = unit.skillIds
    .filter((sid) => sid !== 'basic_attack')
    .some((sid) => {
      const rec = getUnitSkillMastery(unit, sid);
      if (rec.tier >= 4) return false;
      const meta = getSkillMasteryMeta(rec.tier);
      return (
        rec.proficiency >= meta.nextProficiency &&
        gameState.gold >= meta.breakthroughGold &&
        ownedPages >= meta.breakthroughPages
      );
    });

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#efe6d2] text-[#1e1915] safe-top safe-bottom">
      {/* 1. 顶部紧凑固定角色实时五维 + 四页签（带变强红点） */}
      <header className="shrink-0 border-b border-[#3a4254] bg-[#221c18] px-3 py-2 text-[#fdf6e3] shadow">
        <div className="mx-auto max-w-4xl">
          <div className="flex items-center gap-2">
            <div
              className={`shrink-0 rounded-xl border-2 p-0.5 ${(QUALITY_STYLE[unit.quality] ?? QUALITY_STYLE.common).ringCls}`}
            >
              <ChibiAvatar appearance={unit.appearance} size={42} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-nowrap items-center gap-1 overflow-hidden">
                <FactionBadge faction={unit.faction} compact />
                <QualityBadge quality={unit.quality} />
                <span className="font-title truncate text-sm text-white sm:text-base">{unit.name}</span>
                {star > 0 && (
                  <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-amber-400/25 px-1 py-0.5 text-[10px] font-extrabold text-amber-300 tabular-nums">
                    <Star className="h-2.5 w-2.5 fill-amber-400 text-amber-400" />
                    {star}
                  </span>
                )}
                <span className="shrink-0 rounded bg-[#c68b2c]/30 px-1.5 py-0.5 text-[11px] font-bold leading-none text-[#fde047] tabular-nums">
                  Lv.{unit.level}
                </span>
                <InnateTraitBadge traitId={unit.innateTraitId} compact />
              </div>
              <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-[11px] font-bold leading-none tabular-nums sm:text-xs">
                <span className="text-emerald-300">生 {stats.maxHp}</span>
                <span className="text-sky-300">气 {stats.maxMp}</span>
                <span className="text-amber-300">攻 {stats.atk}</span>
                <span className="text-orange-200">防 {stats.def}</span>
                <span className="text-purple-300">速 {stats.spd}</span>
              </div>
            </div>
          </div>

          <div className="mt-2 grid grid-cols-4 gap-1">
            {(
              [
                { id: 'equip', label: '装备', icon: Shield, badge: hasBetterEquip },
                { id: 'refine', label: `洗髓(${ownedPills})`, icon: Sparkles, badge: canRefineNow },
                {
                  id: 'star',
                  label:
                    duplicateFodders.length > 0 && star < MAX_UNIT_STAR
                      ? `升星(${duplicateFodders.length})`
                      : star > 0
                        ? `升星★${star}`
                        : '升星',
                  icon: Star,
                  badge: canStarUpNow,
                },
                { id: 'skills', label: `绝技(${ownedPages})`, icon: BookOpen, badge: canBreakthroughSkill },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              const active = trainTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTrainTab(t.id);
                    setPendingBookId(null);
                  }}
                  className={`relative inline-flex items-center justify-center gap-0.5 whitespace-nowrap rounded-xl px-1 py-1.5 text-[11px] font-bold transition tabular-nums sm:gap-1 sm:text-xs ${
                    active ? 'bg-[#b8332a] text-white shadow' : 'bg-[#322a24] text-[#d6cbb7]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{t.label}</span>
                  {t.badge && !active && (
                    <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-amber-400" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* 2. 中央培养主体 */}
      <main className="mx-auto flex min-h-0 w-full max-w-4xl flex-1 flex-col overflow-hidden px-3 py-2.5">
        {/* === 页签 A：经典「左 5 槽位 · 右独立滚动背包」双列同屏布局（含一键最优穿装 + 属性差值对比） === */}
        {trainTab === 'equip' && (
          <div className="grid min-h-0 flex-1 grid-cols-12 gap-2.5">
            {/* 左列：一键穿最强 + 5 个固定装备槽位 */}
            <div className="col-span-5 flex min-h-0 flex-col gap-1.5 overflow-y-auto pr-0.5">
              <button
                type="button"
                disabled={!hasBetterEquip}
                onClick={() => doAutoEquipUnit(unit.uid)}
                className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-xl py-1.5 text-xs font-extrabold shadow-sm transition active:scale-[0.98] ${
                  hasBetterEquip
                    ? 'bg-[#b8332a] text-white'
                    : 'cursor-not-allowed border border-[#d8c8a8] bg-[#f4ecdb] text-[#8a7965]'
                }`}
              >
                <Wand2 className="h-3.5 w-3.5 shrink-0" />
                {hasBetterEquip ? '一键穿最强' : '已是最强穿戴'}
              </button>

              {EQUIP_SLOTS.map(({ slot, label, statHint }) => {
                const eqId = unit.equipment?.[slot];
                const eqItem = eqId ? ITEMS[eqId] : null;
                const eqStyle = eqItem ? QUALITY_STYLE[eqItem.quality ?? 'common'] : null;
                const selected = activeSlot === slot;
                const slotEnh = unit.slotEnhancements?.[slot];
                const enhLv = slotEnh?.level ?? 0;
                const slotAffix = getEquipAffixDef(slotEnh?.affixId);
                const slotHasUpgrade = equippableItems.some(
                  ({ item }) =>
                    item.equipSlot === slot &&
                    scoreEquipmentItem(item.id) > scoreEquipmentItem(eqId),
                );

                return (
                  <div
                    key={slot}
                    role="button"
                    tabIndex={0}
                    onClick={() => setActiveSlot(slot)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveSlot(slot);
                      }
                    }}
                    className={`relative cursor-pointer rounded-xl border-2 px-2.5 py-2 transition ${
                      selected
                        ? 'border-[#b8332a] bg-[#fffaf0] shadow-sm ring-2 ring-[#b8332a]/20'
                        : eqStyle
                          ? eqStyle.ringCls
                          : 'border-dashed border-[#cbb794] bg-[#fcf8ee]/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#5c4f41]">
                        {label}
                        {enhLv > 0 && (
                          <span className="rounded bg-[#b8332a] px-1 py-0.5 text-[9px] font-extrabold leading-none text-white tabular-nums">
                            +{enhLv}
                          </span>
                        )}
                        {slotHasUpgrade && (
                          <span className="rounded bg-emerald-600 px-1 py-0.5 text-[9px] font-extrabold leading-none text-white">
                            可换强
                          </span>
                        )}
                      </span>
                      {eqItem ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            doUnequipSlot(unit.uid, slot);
                          }}
                          className="rounded bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 active:scale-95"
                        >
                          卸下
                        </button>
                      ) : (
                        <span className="text-[10px] text-[#9b8a74]">{statHint}</span>
                      )}
                    </div>
                    {eqItem ? (
                      <>
                        <div
                          className={`mt-0.5 truncate text-xs font-extrabold ${eqStyle?.textCls ?? 'text-[#1e1915]'}`}
                        >
                          {eqItem.name}
                        </div>
                        <div className="truncate text-[10px] font-semibold text-[#5c4f41] tabular-nums">
                          {formatStatBonus(eqItem.statBonus)}
                        </div>
                      </>
                    ) : (
                      <div className="mt-1 text-[11px] text-[#9b8a74]">未穿戴</div>
                    )}
                    {slotAffix && (
                      <div className="mt-1 flex items-center gap-1">
                        <span
                          className={`rounded px-1 py-0.5 text-[9px] font-extrabold leading-none ${
                            slotAffix.rarity === 'legendary'
                              ? 'bg-amber-400 text-slate-950'
                              : slotAffix.rarity === 'epic'
                                ? 'bg-purple-600 text-white'
                                : 'bg-sky-600 text-white'
                          }`}
                        >
                          {slotAffix.name}
                        </span>
                        <span className="truncate text-[9px] font-semibold text-[#7a542e]">
                          {slotAffix.summary}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* 右列：选中槽位精炼强化条 + 可穿戴装备独立滚动列表 */}
            <div className="col-span-7 flex min-h-0 flex-col rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-2.5 shadow-inner">
              {activeSlot !== 'all' && (() => {
                const slotMeta = EQUIP_SLOTS.find((s) => s.slot === activeSlot);
                const curEnh = unit.slotEnhancements?.[activeSlot];
                const enhLv = curEnh?.level ?? 0;
                const enhCost = getSlotEnhanceCost(enhLv);
                const curAffix = getEquipAffixDef(curEnh?.affixId);
                const previewAffix =
                  pendingAffix && pendingAffix.slot === activeSlot
                    ? getEquipAffixDef(pendingAffix.affixId)
                    : null;

                return (
                  <div className="mb-2 shrink-0 space-y-1.5 rounded-xl border border-[#d6b885] bg-[#fffaf0] p-2 text-[11px]">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1 font-extrabold text-[#5c3d15] tabular-nums">
                        <Hammer className="h-3.5 w-3.5 text-[#b8332a]" />
                        {slotMeta?.label}强化 +{enhLv}/{MAX_SLOT_ENHANCE_LEVEL}
                        {enhLv > 0 && (
                          <span className="text-[#2a6f4e]">(装备+{enhLv * 12}%)</span>
                        )}
                      </span>
                      <span className="text-[10px] font-bold text-[#7a542e] tabular-nums">
                        玄铁精石 ×{ownedStones}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={enhLv >= MAX_SLOT_ENHANCE_LEVEL}
                        onClick={() => doEnhanceEquipSlot(unit.uid, activeSlot)}
                        className="flex-1 rounded-lg bg-[#b8332a] px-2 py-1 text-[11px] font-extrabold text-white active:scale-95 disabled:bg-[#c8beae] disabled:text-[#6d6256] tabular-nums"
                      >
                        {enhLv >= MAX_SLOT_ENHANCE_LEVEL
                          ? '已强化满级'
                          : `强化+${enhLv + 1} (${enhCost.gold}铜${enhCost.stones > 0 ? `+${enhCost.stones}石` : ''})`}
                      </button>

                      {enhLv >= AFFIX_UNLOCK_ENHANCE_LEVEL ? (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              const nextId = doRollSlotAffixPreview(unit.uid, activeSlot, 'stone');
                              if (nextId) setPendingAffix({ slot: activeSlot, affixId: nextId });
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-[#c68b2c] bg-[#fdf4df] px-2 py-1 text-[11px] font-extrabold text-[#6e3b12] active:scale-95"
                          >
                            <RefreshCw className="h-3 w-3" />
                            洗词条(2石)
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const nextId = doRollSlotAffixPreview(unit.uid, activeSlot, 'yuanbao');
                              if (nextId) setPendingAffix({ slot: activeSlot, affixId: nextId });
                            }}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-950 active:scale-95"
                          >
                            <YuanbaoIcon className="h-3.5 w-3.5" />
                            15元宝
                          </button>
                        </>
                      ) : (
                        <span className="self-center text-[10px] font-semibold text-[#8a7965]">
                          +{AFFIX_UNLOCK_ENHANCE_LEVEL}觉醒词条
                        </span>
                      )}
                    </div>

                    {previewAffix && (
                      <div className="space-y-1.5 rounded-lg border border-amber-400 bg-amber-50/90 p-2">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-[#5c3d15]">
                            原：{curAffix ? `【${curAffix.name}】${curAffix.summary}` : '无'}
                          </span>
                          <span className="font-extrabold text-[#b8332a]">
                            新：【{previewAffix.name}】{previewAffix.summary}
                          </span>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              doConfirmSlotAffix(unit.uid, activeSlot, previewAffix.id);
                              setPendingAffix(null);
                            }}
                            className="flex-1 rounded-md bg-[#2a6f4e] py-1 text-[11px] font-extrabold text-white active:scale-95"
                          >
                            确认替换新词条
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingAffix(null)}
                            className="rounded-md border border-[#cbb794] bg-white px-2.5 py-1 text-[11px] font-bold text-[#5c4f41]"
                          >
                            保留原词条
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="mb-2 flex shrink-0 items-center justify-between gap-1 border-b border-[#e5d8bd] pb-1.5">
                <span className="truncate text-xs font-extrabold text-[#5c3d15]">
                  {activeSlot === 'all'
                    ? `全部可穿 (${equippableItems.length})`
                    : `${EQUIP_SLOTS.find((s) => s.slot === activeSlot)?.label}背包 (${visibleEquipItems.length})`}
                </span>
                <button
                  type="button"
                  onClick={() => setActiveSlot(activeSlot === 'all' ? 'weapon' : 'all')}
                  className="shrink-0 rounded-md bg-[#efe3c8] px-2 py-0.5 text-[11px] font-bold text-[#6e3b12]"
                >
                  {activeSlot === 'all' ? '按槽筛选' : '看全部'}
                </button>
              </div>

              <div className="flex-1 space-y-1.5 overflow-y-auto pr-0.5">
                {visibleEquipItems.length === 0 ? (
                  <div className="flex h-full min-h-[140px] flex-col items-center justify-center rounded-xl border border-dashed border-[#d8c8a8] bg-white/60 p-3 text-center text-xs text-[#8a7965]">
                    <p>当前槽位暂无闲置装备</p>
                    <p className="mt-1 text-[11px]">可点击左侧其他槽位、看全部，或前往城池商铺购置</p>
                  </div>
                ) : (
                  visibleEquipItems.map(({ item, qty }) => {
                    const slotMeta = EQUIP_SLOTS.find((s) => s.slot === item.equipSlot);
                    const qStyle = QUALITY_STYLE[item.quality ?? 'common'];
                    const wornId = item.equipSlot ? unit.equipment?.[item.equipSlot] : undefined;
                    const wornItem = wornId ? ITEMS[wornId] : null;
                    const alreadyWearingSame = Boolean(wornId && wornId === item.id);
                    const deltas = alreadyWearingSame
                      ? []
                      : computeStatDeltas(item.statBonus, wornItem?.statBonus);
                    const isUpgrade =
                      !alreadyWearingSame &&
                      scoreEquipmentItem(item.id) > scoreEquipmentItem(wornId);

                    return (
                      <div
                        key={item.id}
                        className={`flex flex-col gap-1.5 rounded-xl border bg-white p-2.5 shadow-sm ${
                          isUpgrade ? 'border-emerald-400/80' : 'border-[#d8c8a8]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1">
                              <span className="rounded bg-[#efe3c8] px-1 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                                {slotMeta?.label}
                              </span>
                              <span className={`truncate text-xs font-extrabold ${qStyle.textCls}`}>
                                {item.name}
                              </span>
                              {isUpgrade && (
                                <span className="rounded bg-emerald-100 px-1 py-0.5 text-[9px] font-extrabold leading-none text-emerald-800">
                                  更强
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-[11px] font-bold text-[#4a3e33] tabular-nums">
                              {formatStatBonus(item.statBonus)}
                            </div>
                            {deltas.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1 tabular-nums">
                                {deltas.map((d) => (
                                  <span
                                    key={d.key}
                                    className={`rounded px-1 py-0.5 text-[10px] font-extrabold leading-none ${
                                      d.delta > 0
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {d.label}
                                    {d.delta > 0 ? `+${d.delta}↑` : `${d.delta}↓`}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                          <span className="shrink-0 rounded bg-[#f4ecdb] px-1.5 py-0.5 text-[10px] font-extrabold text-[#6e5c4a] tabular-nums">
                            ×{qty}
                          </span>
                        </div>
                        <button
                          type="button"
                          disabled={alreadyWearingSame}
                          onClick={() => doEquipItem(unit.uid, item.id)}
                          className="w-full rounded-lg bg-[#2a6f4e] py-1.5 text-xs font-bold text-white active:scale-[0.98] disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                        >
                          {alreadyWearingSame ? '已穿戴同款' : wornItem ? '替换穿戴' : '一键穿戴'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}

        {/* === 页签 B：洗髓升品 === */}
        {trainTab === 'refine' && (
          <div className="flex-1 space-y-3 overflow-y-auto">
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                talentActive
                  ? 'border-purple-400 bg-purple-50 text-purple-950'
                  : 'border-[#dfd0b3] bg-[#fcf8ee] text-[#5c4f41]'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="font-extrabold">无双专属被动：【{talent.name}】</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-extrabold ${
                    talentActive ? 'bg-purple-600 text-white' : 'bg-[#e6dac2] text-[#6e5c4a]'
                  }`}
                >
                  {talentActive ? '已觉醒生效' : '晋升无双解锁'}
                </span>
              </div>
              <p className="mt-1 leading-relaxed">{talent.description}</p>
              <p className="mt-1.5 font-bold text-[#8c5a2b] tabular-nums">
                主动绝技携行槽位：{maxSlots} 槽（
                {maxSlots >= 4 ? '神品满槽已解锁！' : '晋升【神品】解锁第 4 槽！'}）
              </p>
            </div>

            <div className="space-y-3 rounded-2xl border border-[#e0d2b6] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <QualityBadge quality={unit.quality} />
                  <span className="text-xs font-bold text-[#5c4f41] tabular-nums">
                    攻防血气 {Math.round(qualityMeta.statMultiplier * 100)}%
                  </span>
                  {nextQualityMeta && (
                    <>
                      <ArrowRight className="h-4 w-4 text-[#b8332a]" />
                      <QualityBadge quality={nextQualityMeta.id} />
                      <span className="text-xs font-extrabold text-[#2a6f4e] tabular-nums">
                        {Math.round(nextQualityMeta.statMultiplier * 100)}%
                      </span>
                    </>
                  )}
                </div>
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-800 tabular-nums">
                  持有洗髓丹：{ownedPills} 颗
                </span>
              </div>

              {nextQualityMeta ? (
                <>
                  <div>
                    <div className="mb-1 flex items-center justify-between text-xs font-bold tabular-nums">
                      <span className="text-[#5c4f41]">
                        洗髓灵气（失败绝不掉品，满 100% 下次必成）
                      </span>
                      <span
                        className={unit.refinementLuck >= 100 ? 'text-[#b8332a]' : 'text-[#2a6f4e]'}
                      >
                        {unit.refinementLuck >= 100
                          ? '100% ★ 下次必成！'
                          : `${unit.refinementLuck ?? 0}%`}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e9dec6]">
                      <div
                        className={`h-full transition-all ${
                          unit.refinementLuck >= 100
                            ? 'bg-gradient-to-r from-[#b8332a] to-amber-500'
                            : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                        }`}
                        style={{ width: `${Math.min(100, unit.refinementLuck ?? 0)}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c4f41] tabular-nums">
                    <span>
                      本次成功率：
                      <strong className="text-[#1e1915]">
                        {unit.refinementLuck >= 100
                          ? '100%（保底生效）'
                          : `${Math.round(qualityMeta.successRate * 100)}%`}
                      </strong>
                      （失败灵气 +{qualityMeta.luckGainOnFail}%）
                    </span>
                    <span>
                      消耗：<strong className="text-[#b8332a]">洗髓丹 ×{qualityMeta.pillCost}</strong>
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={ownedPills < qualityMeta.pillCost}
                    onClick={() => doRefineQuality(unit.uid)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b8332a] py-3 text-sm font-bold text-white shadow active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                  >
                    <Sparkles className="h-4 w-4" />
                    {ownedPills >= qualityMeta.pillCost
                      ? `立即洗髓升品（消耗 ${qualityMeta.pillCost} 颗洗髓丹）`
                      : `洗髓丹不足（还差 ${qualityMeta.pillCost - ownedPills} 颗，可清支线/爬塔或遇游商购买）`}
                  </button>
                </>
              ) : (
                <div className="rounded-xl bg-amber-50 p-4 text-center text-sm font-bold text-amber-900">
                  ★ 【{unit.name}】已登临绝世【神品】，攻防血气 162%（速度平衡增幅）+ 无双被动 + 4 主动绝技槽全面觉醒！
                </div>
              )}
            </div>

            {/* 易筋洗髓 · 重洗先天特性（对比替换或保留，轻松追金色【天命奇才】/【百战无双】） */}
            <div className="space-y-3 rounded-2xl border border-[#e0d2b6] bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-extrabold text-[#1e1915]">
                    易筋洗髓 · 重洗先天特性
                  </span>
                </div>
                <span className="text-xs font-bold text-[#6e5c4a] tabular-nums">
                  洗髓丹 {ownedPills} · 元宝 {ownedYuanbao}
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#e5d8bd] bg-[#fcf8ee] px-3 py-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="font-bold text-[#5c4f41]">当前先天特性：</span>
                  {unit.innateTraitId ? (
                    <InnateTraitBadge traitId={unit.innateTraitId} />
                  ) : (
                    <span className="font-semibold text-[#8a7965]">暂无特性</span>
                  )}
                </div>
                <span className="font-bold text-[#2a6f4e]">
                  {getInnateTraitDef(unit.innateTraitId)?.summary ?? '重洗必出一条永久特性'}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={ownedPills < 1}
                  onClick={() => {
                    const nextTrait = doRollUnitTraitPreview(unit.uid, 'pill');
                    if (nextTrait) setPendingTraitId(nextTrait);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2a6f4e] py-2.5 text-xs font-extrabold text-white shadow active:scale-[0.98] disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  洗髓丹 ×1 重洗
                </button>
                <button
                  type="button"
                  disabled={ownedYuanbao < 20}
                  onClick={() => {
                    const nextTrait = doRollUnitTraitPreview(unit.uid, 'yuanbao');
                    if (nextTrait) setPendingTraitId(nextTrait);
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-r from-[#b8332a] to-[#c68b2c] py-2.5 text-xs font-extrabold text-white shadow active:scale-[0.98] disabled:bg-[#c8beae] disabled:from-[#c8beae] disabled:to-[#c8beae] disabled:text-[#6d6256]"
                >
                  <YuanbaoIcon className="h-4 w-4" />
                  20 元宝重洗
                </button>
              </div>

              {pendingTraitId && getInnateTraitDef(pendingTraitId) && (
                <div className="space-y-2 rounded-xl border-2 border-amber-400 bg-amber-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-[#6e3b12]">洗出新特性：</span>
                      <InnateTraitBadge traitId={pendingTraitId} />
                    </div>
                    <span className="font-extrabold text-[#b8332a]">
                      {getInnateTraitDef(pendingTraitId)?.summary}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        doConfirmUnitTrait(unit.uid, pendingTraitId);
                        setPendingTraitId(null);
                      }}
                      className="flex-1 rounded-lg bg-[#b8332a] py-2 text-xs font-extrabold text-white shadow active:scale-95"
                    >
                      确认替换新特性
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingTraitId(null)}
                      className="rounded-lg border border-[#c2ae89] bg-white px-4 py-2 text-xs font-bold text-[#3d3227]"
                    >
                      保留原有
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* === 页签 C：同名合魄 · 升星突破（独立单页直达，免滚动） === */}
        {trainTab === 'star' && (
          <div className="flex-1 space-y-3 overflow-y-auto">
            {unit.isHero ? (
              <div className="space-y-2 rounded-2xl border border-[#e0d2b6] bg-white p-4 text-center shadow-sm">
                <div className="mx-auto inline-flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-amber-700">
                  <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
                </div>
                <h3 className="font-title text-base text-[#1e1915]">主将无须同名合魄</h3>
                <p className="text-xs leading-relaxed text-[#5c4f41]">
                  主将【{unit.name}】为乱世唯一之身，可通过<strong>【洗髓】</strong>提升品质觉醒无双被动与神品 4 绝技槽；招降获得的随从名将可在当前【升星】页消耗同名随从最高升至 <strong>★{MAX_UNIT_STAR}</strong>！
                </p>
                <button
                  type="button"
                  onClick={() => setTrainTab('refine')}
                  className="mt-1 inline-flex items-center gap-1 rounded-xl bg-[#b8332a] px-4 py-2 text-xs font-extrabold text-white active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  前往洗髓升品
                </button>
              </div>
            ) : (
              <div className="space-y-3 rounded-2xl border border-[#e0d2b6] bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                    <span className="text-sm font-extrabold text-[#1e1915]">
                      同名合魄 · 升星突破（★{star}/{MAX_UNIT_STAR}）
                    </span>
                  </div>
                  <span className="rounded-lg bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-900 tabular-nums">
                    生/气/攻/防 +{Math.round((starMul.main - 1) * 100)}% · 速 +
                    {Math.round((starMul.spd - 1) * 100)}%
                  </span>
                </div>

                {/* 5 颗星级可视化进度条 */}
                <div className="grid grid-cols-5 gap-1.5 text-center text-[11px] font-bold tabular-nums">
                  {[1, 2, 3, 4, 5].map((lv) => {
                    const reached = star >= lv;
                    return (
                      <div
                        key={lv}
                        className={`rounded-xl border py-1.5 ${
                          reached
                            ? 'border-amber-400 bg-amber-50 text-amber-900'
                            : 'border-[#e5d8bd] bg-[#faf5e8] text-[#8a7965]'
                        }`}
                      >
                        <div className="inline-flex items-center justify-center gap-0.5">
                          <Star
                            className={`h-3 w-3 ${reached ? 'fill-amber-400 text-amber-500' : 'text-[#cbb794]'}`}
                          />
                          ★{lv}
                        </div>
                        <div className="text-[10px]">+{lv * 6}%全属性</div>
                      </div>
                    );
                  })}
                </div>

                <p className="text-xs text-[#5c4f41]">
                  消耗驿馆寄存中的同名随从为其升星（每星永久 +6% 生/气/攻/防、+2% 速度，若素材拥有更稀有的先天特性将自动传承！）。
                </p>

                {unit.innateTraitId && getInnateTraitDef(unit.innateTraitId) && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300/70 bg-amber-50/75 px-3 py-2 text-xs">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#5c3d15]">当前先天特性：</span>
                      <InnateTraitBadge traitId={unit.innateTraitId} />
                    </div>
                    <span className="font-bold text-[#2a6f4e]">
                      {getInnateTraitDef(unit.innateTraitId)?.summary}
                    </span>
                  </div>
                )}

                {star >= MAX_UNIT_STAR ? (
                  <div className="rounded-xl bg-amber-50 p-3 text-center text-xs font-extrabold text-amber-900">
                    ★ 【{unit.name}】已达满星 ★{MAX_UNIT_STAR}，多余同名随从可在【驿馆】直接遣散换取洗髓丹与残页！
                  </div>
                ) : duplicateFodders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#d8c8a8] bg-[#fcf8ee] p-3.5 text-center text-xs text-[#7a6855]">
                    暂无寄存中的同名【{unit.name}】，战斗中招降同名随从并寄存于驿馆即可在此一键合魄升星！
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {duplicateFodders.map((fodder) => {
                      const willInheritTrait =
                        Boolean(fodder.innateTraitId) &&
                        getInnateTraitRarityRank(fodder.innateTraitId) >
                          getInnateTraitRarityRank(unit.innateTraitId);
                      return (
                        <div
                          key={fodder.uid}
                          className="flex items-center justify-between gap-2 rounded-xl border border-[#e5d8bd] bg-[#fffaf0] px-3 py-2"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <ChibiAvatar appearance={fodder.appearance} size={32} />
                            <div className="min-w-0 text-xs">
                              <div className="flex flex-wrap items-center gap-1 font-bold text-[#1e1915]">
                                <span className="truncate">
                                  {fodder.name} Lv.{fodder.level}
                                  {(fodder.star ?? 0) > 0 ? ` ★${fodder.star}` : ''}
                                </span>
                                <InnateTraitBadge traitId={fodder.innateTraitId} compact />
                              </div>
                              <div className="text-[11px] text-[#7a6855]">
                                {willInheritTrait ? (
                                  <span className="font-extrabold text-[#2a6f4e]">
                                    ★ 合魄将传承更稀有的先天特性！
                                  </span>
                                ) : (
                                  fodder.originTag ?? '驿馆寄存'
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => doFuseDuplicateUnit(unit.uid, fodder.uid)}
                            className="shrink-0 rounded-lg bg-[#2a6f4e] px-3 py-1.5 text-xs font-extrabold text-white active:scale-95"
                          >
                            合魄升至 ★{Math.min(MAX_UNIT_STAR, star + 1 + (fodder.star ?? 0))}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* === 页签 C：绝技四重境界升级与技能书 === */}
        {trainTab === 'skills' && (
          <div className="flex-1 space-y-3 overflow-y-auto">
            <div className="flex items-center justify-between rounded-xl border border-[#e0d2b6] bg-[#fdf7e7] px-3 py-2 text-xs">
              <span className="font-semibold text-[#5c4f41]">
                实战施放涨熟练度，亦可消耗【武学残页】灌注并突破四重境界
              </span>
              <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 font-extrabold text-amber-900 tabular-nums">
                残页 ×{ownedPages}
              </span>
            </div>

            <div className="space-y-2.5">
              {unit.skillIds
                .filter((sid) => sid !== 'basic_attack')
                .map((sid) => {
                  const rec = getUnitSkillMastery(unit, sid);
                  const meta = getSkillMasteryMeta(rec.tier);
                  const nextTier = rec.tier < 4 ? ((rec.tier + 1) as SkillMasteryTier) : null;
                  const nextMeta = nextTier ? getSkillMasteryMeta(nextTier) : null;
                  const effectiveSkill = getEffectiveSkillDef(sid, rec.tier);
                  const matchingBook = skillBooks.find((b) => b.item.teachesSkillId === sid);
                  const isMax = rec.tier >= 4;
                  const readyBreakthrough = !isMax && rec.proficiency >= meta.nextProficiency;
                  const pct = isMax
                    ? 100
                    : Math.min(
                        100,
                        Math.round((rec.proficiency / Math.max(1, meta.nextProficiency)) * 100),
                      );
                  const tierBadgeCls =
                    rec.tier === 4
                      ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950'
                      : rec.tier === 3
                        ? 'bg-purple-600 text-white'
                        : rec.tier === 2
                          ? 'bg-blue-600 text-white'
                          : 'bg-stone-200 text-stone-800';

                  const isLocked = lockedSkills.includes(sid);
                  return (
                    <div
                      key={sid}
                      className="rounded-xl border border-[#dfd0b3] bg-white p-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          {effectiveSkill.faction && (
                            <FactionBadge faction={effectiveSkill.faction} />
                          )}
                          <span className="text-sm font-extrabold text-[#1e1915]">
                            {effectiveSkill.name}
                          </span>
                          {isLocked && (
                            <span className="inline-flex items-center gap-0.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                              <Lock className="h-2.5 w-2.5" />
                              本命
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[11px] font-extrabold leading-none ${tierBadgeCls}`}
                          >
                            {meta.name}
                          </span>
                        </div>
                        <span className="text-[11px] font-bold text-[#6e5c4a] tabular-nums">
                          耗气 {effectiveSkill.mpCost} · 冷却 {effectiveSkill.cooldown}
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#4a3e33]">
                        {effectiveSkill.description}
                      </p>
                      <p className="mt-1 text-[11px] font-semibold text-[#8c5a2b]">
                        {getMasteryApexNote(sid)}
                      </p>

                      {!isMax && nextMeta ? (
                        <div className="mt-2.5 space-y-2 border-t border-[#efe4cd] pt-2">
                          <div>
                            <div className="mb-1 flex items-center justify-between text-[11px] font-bold tabular-nums">
                              <span className="text-[#5c4f41]">
                                熟练度 → 突破【{nextMeta.name}】
                              </span>
                              <span
                                className={readyBreakthrough ? 'text-[#b8332a]' : 'text-[#2a6f4e]'}
                              >
                                {rec.proficiency} / {meta.nextProficiency}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9dec6]">
                              <div
                                className={`h-full transition-all ${
                                  readyBreakthrough ? 'bg-[#b8332a]' : 'bg-[#2a6f4e]'
                                }`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            {readyBreakthrough ? (
                              <button
                                type="button"
                                onClick={() => doBreakthroughSkill(unit.uid, sid)}
                                className="flex w-full items-center justify-center gap-1 rounded-xl bg-[#b8332a] py-2 text-xs font-extrabold text-white shadow active:scale-[0.98] tabular-nums"
                              >
                                <Sparkles className="h-3.5 w-3.5" />
                                突破至【{nextMeta.name}】（{meta.breakthroughGold}铜 + {meta.breakthroughPages}残页）
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  disabled={ownedPages <= 0}
                                  onClick={() => doStudySkill(unit.uid, sid, 'wu_xue_can_ye')}
                                  className="rounded-lg border border-[#c68b2c] bg-[#fdf4df] px-2.5 py-1.5 text-xs font-bold text-[#783f04] active:scale-95 disabled:opacity-40"
                                >
                                  研读残页 +{Math.min(25, meta.nextProficiency - rec.proficiency)}熟练（余{ownedPages}）
                                </button>
                                {matchingBook && (
                                  <button
                                    type="button"
                                    onClick={() => doStudySkill(unit.uid, sid, matchingBook.item.id)}
                                    className="rounded-lg bg-[#2a6f4e] px-2.5 py-1.5 text-xs font-bold text-white active:scale-95"
                                  >
                                    用同名秘卷 +{Math.min(90, meta.nextProficiency - rec.proficiency)}熟练
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="mt-2 rounded-lg bg-amber-50 px-2.5 py-1 text-center text-[11px] font-extrabold text-amber-900">
                          ★ 已登临【化境】巅峰，招牌质变全面生效！
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>

            <div className="border-t border-[#dfd0b3] pt-3">
              <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#5c4f41] tabular-nums">
                <span>行囊技能书（学习新绝技）：</span>
                <span>
                  已携 {unit.skillIds.filter((id) => id !== 'basic_attack').length}/{maxSlots} 槽
                </span>
              </div>
              {skillBooks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-[#d8c8a8] bg-white p-3 text-center text-xs text-[#8a7965]">
                  暂无闲置技能书，可在【集市】或偶遇【随机云游商人】时淘到稀有秘卷！
                </p>
              ) : (
                <div className="space-y-2">
                  {skillBooks.map(({ item, qty }) => {
                    const alreadyLearned = Boolean(
                      item.teachesSkillId && unit.skillIds.includes(item.teachesSkillId),
                    );
                    const sk = item.teachesSkillId ? SKILLS[item.teachesSkillId] : null;
                    const activeList = unit.skillIds.filter((id) => id !== 'basic_attack');
                    const slotsFull = activeList.length >= maxSlots;
                    const isReplacingThis = pendingBookId === item.id;

                    return (
                      <div
                        key={item.id}
                        className="rounded-xl border border-[#d6a95e] bg-[#fffaf0] p-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-[#5c3d15]">
                              {item.name}{' '}
                              <span className="text-[11px] text-[#8a6d43] tabular-nums">×{qty}</span>
                            </div>
                            <p className="mt-0.5 line-clamp-1 text-[11px] text-[#5c4f41]">
                              {sk?.description ?? item.description}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={alreadyLearned}
                            onClick={() => {
                              if (slotsFull) {
                                setPendingBookId(isReplacingThis ? null : item.id);
                              } else {
                                doLearnSkillBook(unit.uid, item.id);
                              }
                            }}
                            className="shrink-0 rounded-lg bg-[#b8332a] px-3 py-1.5 text-xs font-bold text-white active:scale-95 disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                          >
                            {alreadyLearned ? '已习得' : slotsFull ? '替换学习' : '学习'}
                          </button>
                        </div>

                        {slotsFull && isReplacingThis && (
                          <div className="mt-2 border-t border-[#e7d4b1] pt-2">
                            <p className="mb-1.5 text-[11px] font-bold text-[#8c5a2b]">
                              槽位已满（神品可解锁第 4 槽），请选择要替换的非本命绝技：
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {activeList.map((oldId) => {
                                const locked = lockedSkills.includes(oldId);
                                return (
                                  <button
                                    key={oldId}
                                    type="button"
                                    disabled={locked}
                                    onClick={() => {
                                      doLearnSkillBook(unit.uid, item.id, oldId);
                                      setPendingBookId(null);
                                    }}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold active:scale-95 ${
                                      locked
                                        ? 'cursor-not-allowed border-[#d8c8a8] bg-[#f4ecdb] text-[#8a7965]'
                                        : 'border-rose-400 bg-white text-rose-800'
                                    }`}
                                  >
                                    {locked && <Lock className="h-3 w-3" />}
                                    {locked
                                      ? `本命锁定「${SKILLS[oldId]?.name ?? oldId}」`
                                      : `替换「${SKILLS[oldId]?.name ?? oldId}」`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {/* 3. 底部固定单手操控栏：返回驿馆 + 上一位 / 下一位 */}
      <footer className="shrink-0 border-t border-[#d8c8a8] bg-[#fcf8ee] px-3 py-2.5 shadow-lg">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] px-3.5 py-2 text-xs font-extrabold text-[#3d3227] active:scale-95 sm:text-sm"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </button>

          {sortedRoster.length > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepUnit(-1)}
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#c2ae89] bg-white px-3 py-2 text-xs font-bold text-[#3d3227] active:scale-95"
              >
                <ChevronLeft className="h-4 w-4" />
                上一位
              </button>
              <span className="text-xs font-bold text-[#6e5c4a] tabular-nums">
                {currentIdx + 1}/{sortedRoster.length}
              </span>
              <button
                type="button"
                onClick={() => stepUnit(1)}
                className="inline-flex items-center gap-0.5 rounded-xl border border-[#c2ae89] bg-white px-3 py-2 text-xs font-bold text-[#3d3227] active:scale-95"
              >
                下一位
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </footer>
    </div>
  );
}
