import {
  computeRosterUnitStats,
  EQUIP_SLOTS,
  getEffectiveSkillDef,
  getMasteryApexNote,
  getMaxActiveSkillSlots,
  getQualityMeta,
  getSkillMasteryMeta,
  getUnitPassiveTalent,
  getUnitSkillMastery,
  isEquipmentItem,
  isPassiveTalentUnlocked,
  ITEMS,
  MAX_PARTY_SIZE,
  SKILLS,
  type EquipSlot,
  type SkillMasteryTier,
} from '@sanguo/core';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  HeartPulse,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { ChibiAvatar } from '../components/ChibiAvatar.js';
import { FactionBadge, QUALITY_STYLE, QualityBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type TrainTab = 'equip' | 'refine' | 'skills';
type RosterFilter = 'all' | 'party' | 'bench';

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

export function TavernPanel() {
  const {
    gameState,
    doRestAtTavern,
    doToggleParty,
    doEquipItem,
    doUnequipSlot,
    doRefineQuality,
    doLearnSkillBook,
    doStudySkill,
    doBreakthroughSkill,
  } = useGameStore();

  const [rosterFilter, setRosterFilter] = useState<RosterFilter>('all');
  // 选中要打开浮窗培养的角色 UID；null 表示关闭浮窗
  const [modalUid, setModalUid] = useState<string | null>(null);
  const [trainTab, setTrainTab] = useState<TrainTab>('equip');
  const [slotFilter, setSlotFilter] = useState<EquipSlot | 'all'>('all');
  // 主动技能槽位已满时用于选择要替换的旧技能
  const [pendingBookId, setPendingBookId] = useState<string | null>(null);

  if (!gameState) return null;

  const equippableItems = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && isEquipmentItem(e.item));

  const visibleEquipItems =
    slotFilter === 'all'
      ? equippableItems
      : equippableItems.filter((e) => e.item.equipSlot === slotFilter);

  const skillBooks = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e) => e.item && e.item.category === 'skill_book');

  const ownedPills = gameState.inventory.xi_sui_dan ?? 0;
  const ownedPages = gameState.inventory.wu_xue_can_ye ?? 0;

  // 出战队伍排在前面，寄存随从排在后面
  const sortedRoster = [...gameState.roster].sort((a, b) => {
    if (a.isHero) return -1;
    if (b.isHero) return 1;
    const aIn = gameState.partyIds.includes(a.uid) ? 0 : 1;
    const bIn = gameState.partyIds.includes(b.uid) ? 0 : 1;
    return aIn - bIn;
  });

  const filteredRoster = sortedRoster.filter((u) => {
    const inParty = gameState.partyIds.includes(u.uid);
    if (rosterFilter === 'party') return inParty;
    if (rosterFilter === 'bench') return !inParty;
    return true;
  });

  const modalIndex = modalUid ? sortedRoster.findIndex((u) => u.uid === modalUid) : -1;
  const modalUnit = modalIndex >= 0 ? sortedRoster[modalIndex] : null;
  const modalStats = modalUnit ? computeRosterUnitStats(modalUnit) : null;
  const modalQualityMeta = modalUnit ? getQualityMeta(modalUnit.quality) : null;
  const nextQualityMeta =
    modalQualityMeta?.next ? getQualityMeta(modalQualityMeta.next) : null;

  const openUnitModal = (uid: string, initialTab: TrainTab = 'equip') => {
    setModalUid(uid);
    setTrainTab(initialTab);
    setSlotFilter('all');
    setPendingBookId(null);
  };

  const stepModalUnit = (delta: number) => {
    if (modalIndex < 0 || sortedRoster.length <= 1) return;
    const nextIdx = (modalIndex + delta + sortedRoster.length) % sortedRoster.length;
    setModalUid(sortedRoster[nextIdx].uid);
    setSlotFilter('all');
    // 修复 #13：切换角色时清除前一位角色的待替换技能书状态
    setPendingBookId(null);
  };

  return (
    <div className="space-y-3">
      {/* 驿馆顶栏与免费一键休整 */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] px-3 py-2.5 shadow-sm">
        <div>
          <h2 className="font-title text-base text-[#1e1915]">江湖驿馆 · 点角色即可培养</h2>
          <p className="text-xs text-[#5c4f41] tabular-nums">
            出战 {gameState.partyIds.length}/{MAX_PARTY_SIZE} 人 · 名册 {gameState.roster.length} 人 · 洗髓丹 {ownedPills} 颗
          </p>
        </div>
        <button
          type="button"
          onClick={doRestAtTavern}
          className="inline-flex items-center gap-1 rounded-xl bg-[#2a6f4e] px-3 py-2 text-xs font-bold text-white shadow active:scale-95 sm:text-sm"
        >
          <HeartPulse className="h-4 w-4" />
          免费休整
        </button>
      </div>

      {/* 随从筛选条（人数多时一秒切换出战中/寄存库） */}
      <div className="flex items-center gap-1.5">
        {(
          [
            { id: 'all', label: `全部 (${gameState.roster.length})` },
            { id: 'party', label: `出战中 (${gameState.partyIds.length})` },
            {
              id: 'bench',
              label: `驿馆寄存 (${Math.max(0, gameState.roster.length - gameState.partyIds.length)})`,
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setRosterFilter(tab.id)}
            className={`rounded-xl border px-2.5 py-1 text-xs font-bold transition tabular-nums ${
              rosterFilter === tab.id
                ? 'border-[#b8332a] bg-[#b8332a] text-white'
                : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 紧凑随从卡片列表（点击卡片或【培养】立刻弹出浮窗，无需下拉） */}
      <div className="grid gap-2 sm:grid-cols-2">
        {filteredRoster.map((unit) => {
          const inParty = gameState.partyIds.includes(unit.uid);
          const stats = computeRosterUnitStats(unit);
          const qStyle = QUALITY_STYLE[unit.quality ?? 'common'] ?? QUALITY_STYLE.common;
          const equippedCount = EQUIP_SLOTS.filter((s) => Boolean(unit.equipment?.[s.slot])).length;

          return (
            <div
              key={unit.uid}
              onClick={() => openUnitModal(unit.uid, 'equip')}
              className={`cursor-pointer rounded-xl border-2 p-2.5 transition active:scale-[0.99] ${
                inParty
                  ? 'border-[#2a6f4e]/65 bg-[#fcf8ee] hover:border-[#b8332a]'
                  : 'border-[#d8c8a8] bg-[#f4ecdb] hover:border-[#b8332a]'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <div className={`rounded-xl border-2 p-0.5 ${qStyle.ringCls}`}>
                  <ChibiAvatar appearance={unit.appearance} size={50} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1">
                    <FactionBadge faction={unit.faction} />
                    <QualityBadge quality={unit.quality} />
                    <span className="truncate text-sm font-bold text-[#1e1915]">{unit.name}</span>
                    <span className="rounded bg-[#2b221c] px-1.5 py-0.5 text-[11px] font-bold text-[#f4d58d] tabular-nums">
                      Lv.{unit.level}
                    </span>
                  </div>

                  <div className="mt-1 grid grid-cols-2 gap-x-2 gap-y-0.5 text-xs font-bold tabular-nums">
                    <span className="text-[#227a4d]">
                      生 {unit.hp}/{stats.maxHp}
                    </span>
                    <span className="text-[#1d4e89]">
                      气 {unit.mp}/{stats.maxMp}
                    </span>
                    <span className="text-[#6e3b12]">
                      攻 {stats.atk} · 防 {stats.def}
                    </span>
                    <span className="text-[#5c3d7a]">
                      速 {stats.spd} · 装 {equippedCount}/5
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 border-t border-[#e5d8bd] pt-2">
                <div className="flex flex-wrap gap-1">
                  {unit.skillIds
                    .filter((id) => id !== 'basic_attack')
                    .slice(0, 3)
                    .map((sid) => (
                      <span
                        key={sid}
                        className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[11px] font-bold text-[#4a351e]"
                      >
                        {SKILLS[sid]?.name ?? sid}
                      </span>
                    ))}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openUnitModal(unit.uid, 'equip');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#b8332a] px-2.5 py-1 text-xs font-bold text-white active:scale-95"
                  >
                    <SlidersHorizontal className="h-3 w-3" />
                    培养
                  </button>
                  {unit.isHero ? (
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#b8332a]/15 px-2 py-1 text-[11px] font-bold text-[#b8332a]">
                      <Users className="h-3 w-3" />
                      主将
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        doToggleParty(unit.uid);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold active:scale-95 ${
                        inParty
                          ? 'border border-[#9a8668] bg-white text-[#4a3e33]'
                          : 'bg-[#2a6f4e] text-white'
                      }`}
                    >
                      {inParty ? '寄存' : '出战'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 角色培养浮窗 Modal（五槽装备 / 洗髓升品 / 技能书零滚动直达） */}
      {modalUnit && modalStats && modalQualityMeta && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-2 sm:items-center sm:p-4"
          onClick={() => setModalUid(null)}
        >
          <div
            className="flex max-h-[88vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-[#c68b2c] bg-[#f6f0e2] text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 浮窗固定顶栏：X 绝对定位在最右上角，与下方大号切换按钮彻底隔离防误触 */}
            <div className="relative shrink-0 border-b border-[#d8c8a8] bg-[#221c18] px-3.5 py-3 text-[#fdf6e3]">
              <button
                type="button"
                aria-label="关闭培养浮窗"
                onClick={() => setModalUid(null)}
                className="absolute right-2.5 top-2.5 z-10 rounded-lg border border-white/25 bg-white/10 p-1.5 text-white hover:bg-white/20 active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex min-w-0 items-center gap-2.5 pr-10">
                <div
                  className={`rounded-xl border-2 p-0.5 ${(QUALITY_STYLE[modalUnit.quality] ?? QUALITY_STYLE.common).ringCls}`}
                >
                  <ChibiAvatar appearance={modalUnit.appearance} size={46} />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <FactionBadge faction={modalUnit.faction} />
                    <QualityBadge quality={modalUnit.quality} />
                    <span className="font-title truncate text-base text-white">
                      {modalUnit.name}
                    </span>
                    <span className="rounded bg-[#c68b2c]/30 px-1.5 py-0.5 text-[11px] font-bold text-[#fde047] tabular-nums">
                      Lv.{modalUnit.level}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-x-2.5 gap-y-0.5 text-xs font-bold tabular-nums">
                    <span className="text-emerald-300">生 {modalStats.maxHp}</span>
                    <span className="text-sky-300">气 {modalStats.maxMp}</span>
                    <span className="text-amber-300">攻 {modalStats.atk}</span>
                    <span className="text-orange-200">防 {modalStats.def}</span>
                    <span className="text-purple-300">速 {modalStats.spd}</span>
                  </div>
                </div>
              </div>

              {/* 独立大号角色切换条（远离右上角关闭按钮，防止移动端误触） */}
              {sortedRoster.length > 1 && (
                <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#2d2520] px-2 py-1">
                  <button
                    type="button"
                    aria-label="上一位角色"
                    onClick={() => stepModalUnit(-1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#f4d58d] active:scale-95"
                  >
                    <ChevronLeft className="h-5 w-5" />
                    上一位
                  </button>
                  <span className="text-xs font-bold text-[#d6cbb7] tabular-nums">
                    名册 {modalIndex + 1} / {sortedRoster.length}
                  </span>
                  <button
                    type="button"
                    aria-label="下一位角色"
                    onClick={() => stepModalUnit(1)}
                    className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#f4d58d] active:scale-95"
                  >
                    下一位
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </div>
              )}

              {/* 浮窗内三标签页切换（精简文案 + whitespace-nowrap 彻底解决手机端换行） */}
              <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'equip', label: '五槽装备', icon: Shield },
                    { id: 'refine', label: `洗髓 (${ownedPills})`, icon: Sparkles },
                    { id: 'skills', label: `绝技 (${ownedPages}页)`, icon: BookOpen },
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
                      className={`inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-xl px-1.5 py-2 text-[11px] font-bold transition tabular-nums sm:text-xs ${
                        active
                          ? 'bg-[#b8332a] text-white shadow'
                          : 'bg-[#322a24] text-[#d6cbb7]'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 浮窗内部可滚动主体 */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-4">
              {/* 1. 五槽位装备面板 */}
              {trainTab === 'equip' && (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {EQUIP_SLOTS.map(({ slot, label, statHint }) => {
                      const eqId = modalUnit.equipment?.[slot];
                      const eqItem = eqId ? ITEMS[eqId] : null;
                      const eqStyle = eqItem
                        ? QUALITY_STYLE[eqItem.quality ?? 'common']
                        : null;

                      return (
                        <div
                          key={slot}
                          onClick={() => setSlotFilter(slotFilter === slot ? 'all' : slot)}
                          className={`cursor-pointer rounded-xl border-2 p-2.5 transition ${
                            slotFilter === slot
                              ? 'border-[#b8332a] bg-[#fffaf0]'
                              : eqStyle
                                ? eqStyle.ringCls
                                : 'border-dashed border-[#cbb794] bg-white/80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-xs font-bold text-[#6e5c4a]">{label}</span>
                            {eqItem ? (
                              <button
                                type="button"
                                title="卸下装备"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  doUnequipSlot(modalUnit.uid, slot);
                                }}
                                className="rounded bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700 hover:bg-rose-100"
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
                                className={`mt-1 truncate text-xs font-extrabold ${eqStyle?.textCls ?? 'text-[#1e1915]'}`}
                              >
                                {eqItem.name}
                              </div>
                              <div className="mt-0.5 truncate text-[11px] font-semibold text-[#5c4f41] tabular-nums">
                                {formatStatBonus(eqItem.statBonus)}
                              </div>
                            </>
                          ) : (
                            <div className="mt-1.5 text-xs text-[#9b8a74]">点击筛选此槽装备</div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <div>
                    <div className="mb-1.5 flex items-center justify-between text-xs">
                      <span className="font-bold text-[#5c4f41]">
                        行囊可穿装备（
                        {slotFilter === 'all'
                          ? '全部部位'
                          : EQUIP_SLOTS.find((s) => s.slot === slotFilter)?.label}
                        ）：
                      </span>
                      {slotFilter !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSlotFilter('all')}
                          className="font-bold text-[#b8332a]"
                        >
                          显示全部
                        </button>
                      )}
                    </div>

                    {visibleEquipItems.length === 0 ? (
                      <p className="rounded-xl border border-dashed border-[#d8c8a8] bg-white p-3.5 text-center text-xs text-[#8a7965]">
                        暂无对应部位闲置装备，可前往【出征】刷怪掉落或到【集市】→「五槽装备」选购！
                      </p>
                    ) : (
                      <div className="grid gap-1.5 sm:grid-cols-2">
                        {visibleEquipItems.map(({ item, qty }) => {
                          const slotMeta = EQUIP_SLOTS.find((s) => s.slot === item.equipSlot);
                          const qStyle = QUALITY_STYLE[item.quality ?? 'common'];
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => doEquipItem(modalUnit.uid, item.id)}
                              className="flex items-center justify-between gap-2 rounded-xl border border-[#cbb794] bg-white px-2.5 py-2 text-left hover:border-[#b8332a] active:scale-[0.99]"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-1">
                                  <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                                    {slotMeta?.label}
                                  </span>
                                  <span className={`truncate text-xs font-extrabold ${qStyle.textCls}`}>
                                    {item.name}
                                  </span>
                                  <span className="text-[11px] font-bold text-[#6e5c4a] tabular-nums">
                                    ×{qty}
                                  </span>
                                </div>
                                <div className="mt-0.5 text-[11px] font-semibold text-[#5c4f41] tabular-nums">
                                  {formatStatBonus(item.statBonus)}
                                </div>
                              </div>
                              <span className="shrink-0 rounded-lg bg-[#2a6f4e] px-2.5 py-1 text-xs font-bold text-white">
                                穿戴
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* 2. 洗髓升品面板（含无双专属被动与神品第4绝技槽里程碑展示） */}
              {trainTab === 'refine' && (() => {
                const talent = getUnitPassiveTalent(modalUnit.templateId, modalUnit.heroClassId);
                const talentActive = isPassiveTalentUnlocked(modalUnit.quality);
                const maxSlots = getMaxActiveSkillSlots(modalUnit.quality);
                return (
                <div className="space-y-3">
                  {/* 无双被动天赋 & 神品技能槽里程碑卡片 */}
                  <div
                    className={`rounded-xl border p-3 text-xs ${
                      talentActive
                        ? 'border-purple-400 bg-purple-50 text-purple-950'
                        : 'border-[#dfd0b3] bg-[#fcf8ee] text-[#5c4f41]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-extrabold">
                        无双专属被动：【{talent.name}】
                      </span>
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
                      主动绝技携行槽位：{maxSlots} 槽（{maxSlots >= 4 ? '神品满槽已解锁！' : '晋升【神品】解锁第 4 槽！'}）
                    </p>
                  </div>

                  <div className="space-y-3 rounded-xl border border-[#e0d2b6] bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <QualityBadge quality={modalUnit.quality} />
                      <span className="text-xs font-bold text-[#5c4f41] tabular-nums">
                        攻防血气 {Math.round(modalQualityMeta.statMultiplier * 100)}%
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
                            className={
                              modalUnit.refinementLuck >= 100
                                ? 'text-[#b8332a]'
                                : 'text-[#2a6f4e]'
                            }
                          >
                            {modalUnit.refinementLuck >= 100
                              ? '100% ★ 下次必成！'
                              : `${modalUnit.refinementLuck ?? 0}%`}
                          </span>
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e9dec6]">
                          <div
                            className={`h-full transition-all ${
                              modalUnit.refinementLuck >= 100
                                ? 'bg-gradient-to-r from-[#b8332a] to-amber-500'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500'
                            }`}
                            style={{ width: `${Math.min(100, modalUnit.refinementLuck ?? 0)}%` }}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#5c4f41] tabular-nums">
                        <span>
                          本次成功率：
                          <strong className="text-[#1e1915]">
                            {modalUnit.refinementLuck >= 100
                              ? '100%（保底生效）'
                              : `${Math.round(modalQualityMeta.successRate * 100)}%`}
                          </strong>
                          （失败灵气 +{modalQualityMeta.luckGainOnFail}%）
                        </span>
                        <span>
                          消耗：
                          <strong className="text-[#b8332a]">
                            洗髓丹 ×{modalQualityMeta.pillCost}
                          </strong>
                        </span>
                      </div>

                      <button
                        type="button"
                        disabled={ownedPills < modalQualityMeta.pillCost}
                        onClick={() => doRefineQuality(modalUnit.uid)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#b8332a] py-3 text-sm font-bold text-white shadow active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                      >
                        <Sparkles className="h-4 w-4" />
                        {ownedPills >= modalQualityMeta.pillCost
                          ? `立即洗髓升品（消耗 ${modalQualityMeta.pillCost} 颗洗髓丹）`
                          : `洗髓丹不足（还差 ${modalQualityMeta.pillCost - ownedPills} 颗，可清支线或集市购买）`}
                      </button>
                    </>
                  ) : (
                    <div className="rounded-xl bg-amber-50 p-4 text-center text-sm font-bold text-amber-900">
                      ★ 【{modalUnit.name}】已登临绝世【神品】，攻防血气 162%（速度平衡增幅）+ 无双被动 + 4 主动绝技槽全面觉醒！
                    </div>
                  )}
                  </div>
                </div>
                );
              })()}

              {/* 3. 绝技四重境界升级（入门 → 精通 → 大成 → 化境）与技能书研习 */}
              {trainTab === 'skills' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-xl border border-[#e0d2b6] bg-[#fdf7e7] px-3 py-2 text-xs">
                    <span className="font-semibold text-[#5c4f41]">
                      实战施放自动涨熟练度，亦可用【武学残页】灌注并突破境界
                    </span>
                    <span className="shrink-0 rounded-lg bg-amber-100 px-2 py-0.5 font-extrabold text-amber-900 tabular-nums">
                      残页 ×{ownedPages}
                    </span>
                  </div>

                  {/* 已习得主动绝技境界升级列表 */}
                  <div className="space-y-2.5">
                    {modalUnit.skillIds
                      .filter((sid) => sid !== 'basic_attack')
                      .map((sid) => {
                        const rec = getUnitSkillMastery(modalUnit, sid);
                        const meta = getSkillMasteryMeta(rec.tier);
                        const nextTier =
                          rec.tier < 4 ? ((rec.tier + 1) as SkillMasteryTier) : null;
                        const nextMeta = nextTier ? getSkillMasteryMeta(nextTier) : null;
                        const effectiveSkill = getEffectiveSkillDef(sid, rec.tier);
                        const matchingBook = skillBooks.find(
                          (b) => b.item.teachesSkillId === sid,
                        );
                        const isMax = rec.tier >= 4;
                        const readyBreakthrough =
                          !isMax && rec.proficiency >= meta.nextProficiency;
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
                                      className={
                                        readyBreakthrough ? 'text-[#b8332a]' : 'text-[#2a6f4e]'
                                      }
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
                                      onClick={() => doBreakthroughSkill(modalUnit.uid, sid)}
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
                                        onClick={() =>
                                          doStudySkill(modalUnit.uid, sid, 'wu_xue_can_ye')
                                        }
                                        className="rounded-lg border border-[#c68b2c] bg-[#fdf4df] px-2.5 py-1.5 text-xs font-bold text-[#783f04] active:scale-95 disabled:opacity-40"
                                      >
                                        研读残页 +{Math.min(25, meta.nextProficiency - rec.proficiency)}熟练（余{ownedPages}）
                                      </button>
                                      {matchingBook && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            doStudySkill(modalUnit.uid, sid, matchingBook.item.id)
                                          }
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

                  {/* 行囊新技能书研习区（支持 3 槽上限 / 神品 4 槽，满槽可替换旧技） */}
                  <div className="border-t border-[#dfd0b3] pt-3">
                    <div className="mb-2 flex items-center justify-between text-xs font-bold text-[#5c4f41] tabular-nums">
                      <span>行囊技能书（学习新绝技）：</span>
                      <span>
                        已携 {modalUnit.skillIds.filter((id) => id !== 'basic_attack').length}/
                        {getMaxActiveSkillSlots(modalUnit.quality)} 槽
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
                            item.teachesSkillId && modalUnit.skillIds.includes(item.teachesSkillId),
                          );
                          const sk = item.teachesSkillId ? SKILLS[item.teachesSkillId] : null;
                          const activeList = modalUnit.skillIds.filter((id) => id !== 'basic_attack');
                          const slotsFull =
                            activeList.length >= getMaxActiveSkillSlots(modalUnit.quality);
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
                                      doLearnSkillBook(modalUnit.uid, item.id);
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
                                    槽位已满（神品可解锁第 4 槽），请选择要替换的旧绝技：
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {activeList.map((oldId) => (
                                      <button
                                        key={oldId}
                                        type="button"
                                        onClick={() => {
                                          doLearnSkillBook(modalUnit.uid, item.id, oldId);
                                          setPendingBookId(null);
                                        }}
                                        className="rounded-lg border border-rose-400 bg-white px-2 py-1 text-[11px] font-bold text-rose-800 active:scale-95"
                                      >
                                        替换「{SKILLS[oldId]?.name ?? oldId}」
                                      </button>
                                    ))}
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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
