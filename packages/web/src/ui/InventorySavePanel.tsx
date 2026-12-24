import {
  isEquipmentItem,
  ITEMS,
  SKILLS,
  type ItemCategory,
  type ItemDef,
} from '@sanguo/core';
import {
  BookOpen,
  Crown,
  Footprints,
  Heart,
  Package,
  Scroll,
  Shield,
  Sparkles,
  Sword,
  Watch,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { FactionBadge, QUALITY_STYLE, QualityBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type BagFilter = 'all' | 'equipment' | 'consumable' | 'special' | 'skill_book';

const CATEGORY_LABEL: Record<ItemCategory, string> = {
  consumable: '丹药',
  material: '洗髓',
  talisman: '招降符',
  skill_book: '技能书',
  weapon: '武器',
  helmet: '头饰',
  armor: '衣服',
  bracer: '护腕',
  boots: '鞋子',
};

const STAT_LABEL: Record<string, string> = {
  maxHp: '生命',
  maxMp: '真气',
  atk: '攻击',
  def: '防御',
  spd: '速度',
};

function renderCategoryIcon(category: ItemCategory) {
  const cls = 'h-6 w-6';
  switch (category) {
    case 'weapon':
      return <Sword className={`${cls} text-[#b8332a]`} />;
    case 'helmet':
      return <Crown className={`${cls} text-[#c68b2c]`} />;
    case 'armor':
      return <Shield className={`${cls} text-[#1d4e89]`} />;
    case 'bracer':
      return <Watch className={`${cls} text-[#7c3aed]`} />;
    case 'boots':
      return <Footprints className={`${cls} text-[#2a6f4e]`} />;
    case 'consumable':
      return <Heart className={`${cls} text-rose-600`} />;
    case 'material':
      return <Sparkles className={`${cls} text-blue-600`} />;
    case 'talisman':
      return <Scroll className={`${cls} text-amber-600`} />;
    case 'skill_book':
      return <BookOpen className={`${cls} text-purple-700`} />;
  }
}

function buildHighlights(item: ItemDef): string[] {
  const tags: string[] = [];
  if (item.revive) tags.push('复活阵亡队友');
  if (item.healHp) tags.push(`生命 +${item.healHp}`);
  if (item.healMp) tags.push(`真气 +${item.healMp}`);
  if (item.captureBonus) tags.push(`招降率 +${Math.round(item.captureBonus * 100)}%`);
  if (item.statBonus) {
    for (const [k, v] of Object.entries(item.statBonus)) {
      if (v) tags.push(`${STAT_LABEL[k] ?? k} +${v}`);
    }
  }
  return tags;
}

/** 经典 RPG 格子行囊（手机 4 列 / 桌面 6 列 + 点击格子弹详情浮窗） */
export function InventorySavePanel() {
  const { gameState, setTownTab } = useGameStore();
  const [filter, setFilter] = useState<BagFilter>('all');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  if (!gameState) return null;

  const allEntries = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e): e is { item: ItemDef; qty: number } => Boolean(e.item));

  const matchFilter = (item: ItemDef, f: BagFilter) => {
    if (f === 'all') return true;
    if (f === 'equipment') return isEquipmentItem(item);
    if (f === 'consumable') return item.category === 'consumable';
    if (f === 'special') return item.category === 'material' || item.category === 'talisman';
    if (f === 'skill_book') return item.category === 'skill_book';
    return true;
  };

  const visibleEntries = allEntries.filter(({ item }) => matchFilter(item, filter));

  // 凑齐整行空背包格，增强传统 RPG 格子行囊的紧凑美感（最少 16 格）
  const minSlots = 16;
  const emptySlotCount = Math.max(
    0,
    Math.max(minSlots, Math.ceil(visibleEntries.length / 4) * 4) - visibleEntries.length,
  );

  const selectedEntry = selectedItemId
    ? allEntries.find((e) => e.item.id === selectedItemId) ?? null
    : null;
  const selectedSkill =
    selectedEntry?.item.teachesSkillId ? SKILLS[selectedEntry.item.teachesSkillId] : null;

  const filterTabs: Array<{ id: BagFilter; label: string; count: number }> = [
    { id: 'all', label: '全部', count: allEntries.length },
    {
      id: 'equipment',
      label: '装备',
      count: allEntries.filter((e) => matchFilter(e.item, 'equipment')).length,
    },
    {
      id: 'consumable',
      label: '丹药',
      count: allEntries.filter((e) => matchFilter(e.item, 'consumable')).length,
    },
    {
      id: 'special',
      label: '洗髓·灵符',
      count: allEntries.filter((e) => matchFilter(e.item, 'special')).length,
    },
    {
      id: 'skill_book',
      label: '技能书',
      count: allEntries.filter((e) => matchFilter(e.item, 'skill_book')).length,
    },
  ];

  const canUseInTavern = Boolean(
    selectedEntry &&
      (isEquipmentItem(selectedEntry.item) ||
        selectedEntry.item.category === 'material' ||
        selectedEntry.item.category === 'skill_book'),
  );

  return (
    <div className="space-y-3">
      {/* 精简行囊顶栏 */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] px-3 py-2 shadow-sm">
        <div className="flex items-center gap-1.5">
          <Package className="h-4 w-4 text-[#b8332a]" />
          <h2 className="font-title text-base text-[#1e1915]">随身行囊</h2>
          <span className="text-xs text-[#6e5c4a] tabular-nums">（点格子看详情）</span>
        </div>
        <span className="rounded-lg bg-[#efe3c8] px-2 py-0.5 text-xs font-bold text-[#6e3b12] tabular-nums">
          共 {allEntries.length} 种
        </span>
      </div>

      {/* 分类筛选胶囊 */}
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
        {filterTabs.map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold transition tabular-nums ${
                active
                  ? 'border-[#b8332a] bg-[#b8332a] text-white'
                  : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded px-1 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-[#e9dec6] text-[#5c4f41]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 经典 RPG 方形格子背包（手机 4 列 / 平板桌面 6 列） */}
      <section className="rounded-2xl border-2 border-[#d8c8a8] bg-[#efe5cf] p-2.5 shadow-inner sm:p-3">
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
          {visibleEntries.map(({ item, qty }) => {
            const qStyle = QUALITY_STYLE[item.quality ?? 'common'] ?? QUALITY_STYLE.common;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedItemId(item.id)}
                className={`relative flex aspect-square flex-col items-center justify-between rounded-xl border-2 p-1.5 text-center shadow-sm transition active:scale-95 ${qStyle.ringCls}`}
              >
                {/* 左上角极简部位/品类微标 */}
                <span className="self-start rounded bg-[#2b221c]/80 px-1 py-0.5 text-[9px] font-bold leading-none text-[#f4d58d]">
                  {CATEGORY_LABEL[item.category]}
                </span>

                {/* 中央品类图标 */}
                <div className="my-auto">{renderCategoryIcon(item.category)}</div>

                {/* 底部物品短名 */}
                <span
                  className={`w-full truncate text-[11px] font-extrabold leading-tight ${qStyle.textCls}`}
                >
                  {item.name.replace(/[《》]/g, '')}
                </span>

                {/* 右上角醒目数量角标 */}
                <span className="absolute -right-1 -top-1 rounded-md bg-[#221c18] px-1.5 py-0.5 text-[10px] font-extrabold leading-none text-[#fde047] shadow tabular-nums">
                  {qty}
                </span>
              </button>
            );
          })}

          {/* 空背包格子占位 */}
          {Array.from({ length: emptySlotCount }).map((_, idx) => (
            <div
              key={`empty_${idx}`}
              className="aspect-square rounded-xl border border-dashed border-[#cdbba0] bg-[#e6dac1]/60"
            />
          ))}
        </div>
      </section>

      {/* 物品详情浮窗 */}
      {selectedEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setSelectedItemId(null)}
        >
          <div
            className="relative w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#fcf8ee] p-5 text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="关闭物品详情"
              onClick={() => setSelectedItemId(null)}
              className="absolute right-3 top-3 rounded-lg border border-[#d8c8a8] bg-white p-1.5 text-[#5c4f41] active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-3 pr-10">
              <div
                className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border-2 ${(QUALITY_STYLE[selectedEntry.item.quality ?? 'common'] ?? QUALITY_STYLE.common).ringCls}`}
              >
                {renderCategoryIcon(selectedEntry.item.category)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <QualityBadge quality={selectedEntry.item.quality} />
                  <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-xs font-bold text-[#6e3b12]">
                    {CATEGORY_LABEL[selectedEntry.item.category]}
                  </span>
                </div>
                <h3 className="font-title mt-1 truncate text-lg text-[#1e1915]">
                  {selectedEntry.item.name}
                </h3>
                <div className="text-xs font-semibold text-[#6e5c4a] tabular-nums">
                  持有：{selectedEntry.qty} 件 · 参考价 {selectedEntry.item.price} 铜
                </div>
              </div>
            </div>

            <div className="mt-3.5 rounded-xl border border-[#dfd0b3] bg-white p-3.5">
              <p className="text-sm leading-relaxed text-[#2b241e]">
                {selectedEntry.item.description}
              </p>

              {buildHighlights(selectedEntry.item).length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {buildHighlights(selectedEntry.item).map((tag) => (
                    <span
                      key={tag}
                      className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {selectedSkill && (
                <div className="mt-3 rounded-xl border border-[#e3c999] bg-[#fdf4df] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      {selectedSkill.faction && <FactionBadge faction={selectedSkill.faction} />}
                      <span className="text-sm font-extrabold text-[#5c3d15]">
                        绝技：【{selectedSkill.name}】
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#7a542e] tabular-nums">
                      {selectedSkill.mpCost}气 · 冷却{selectedSkill.cooldown}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#4a351e]">
                    {selectedSkill.description}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setSelectedItemId(null)}
                className="flex-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-bold text-[#3d3227]"
              >
                关闭
              </button>
              {canUseInTavern && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedItemId(null);
                    setTownTab('tavern');
                  }}
                  className="flex-1 rounded-xl bg-[#2a6f4e] py-2.5 text-sm font-bold text-white"
                >
                  前往驿馆使用
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
