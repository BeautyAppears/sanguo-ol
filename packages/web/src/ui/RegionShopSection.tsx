import {
  getRegionDef,
  getSellUnitPrice,
  isEquipmentItem,
  ITEMS,
  REGION_SHOPS,
  type ItemCategory,
  type ItemDef,
} from '@sanguo/core';
import { Coins, Flame, ShoppingBag, Sparkles, Store, Sword, Tag } from 'lucide-react';
import { useState } from 'react';
import { QUALITY_STYLE, QualityBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type ShopTab = 'general' | 'armory' | 'sell';

const SLOT_TAG: Record<ItemCategory, string> = {
  consumable: '丹药',
  material: '养成',
  talisman: '灵符',
  skill_book: '秘卷',
  weapon: '武器',
  helmet: '头饰',
  armor: '衣服',
  bracer: '护腕',
  boots: '鞋子',
};

const STAT_SHORT: Record<string, string> = {
  maxHp: '生',
  maxMp: '气',
  atk: '攻',
  def: '防',
  spd: '速',
};

function formatStats(item: ItemDef): string {
  if (!item.statBonus) return item.description;
  const parts = Object.entries(item.statBonus)
    .filter(([, v]) => Boolean(v))
    .map(([k, v]) => `${STAT_SHORT[k] ?? k}+${v}`);
  return parts.length > 0 ? parts.join(' · ') : item.description;
}

/**
 * 城池内置官方商铺（道具商 / 武器兵甲商 / 旧物回收）+ 限时现身的【随机云游商人】扫货专区。
 * 与玩家自由交易【集市】彻底分家，不同城池出售对应等级的特色物资！
 */
export function RegionShopSection() {
  const { gameState, doBuyFromShop, doSellItem, doBuyFromWanderingMerchant } = useGameStore();
  const [shopTab, setShopTab] = useState<ShopTab>('general');

  if (!gameState) return null;

  const regionId = gameState.currentRegionId ?? 'heifeng';
  const region = getRegionDef(regionId);
  const stock = REGION_SHOPS[regionId] ?? REGION_SHOPS.heifeng;
  const wm = gameState.wanderingMerchant;
  const wmHere = Boolean(wm && wm.regionId === regionId);

  const generalItems = stock.generalItemIds.map((id) => ITEMS[id]).filter(Boolean);
  const armoryItems = stock.armoryItemIds.map((id) => ITEMS[id]).filter(Boolean);

  const sellableEntries = Object.entries(gameState.inventory)
    .filter(([, qty]) => qty > 0)
    .map(([id, qty]) => ({ item: ITEMS[id], qty }))
    .filter((e): e is { item: ItemDef; qty: number } => Boolean(e.item))
    .sort((a, b) => Number(isEquipmentItem(b.item)) - Number(isEquipmentItem(a.item)));

  return (
    <div className="space-y-3">
      {/* 1. 随机云游奇遇商人（若恰好现身于当前城池，金色特惠专区置顶！） */}
      {wmHere && wm && (
        <section className="rounded-2xl border-2 border-amber-500 bg-gradient-to-br from-[#fffbeb] to-[#fef3c7] p-3.5 shadow-md">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-600" />
              <span className="font-title text-base text-[#78350f]">
                云游奇商 · {wm.name}
              </span>
              <span className="rounded bg-amber-600 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                {wm.title}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-700 px-2.5 py-0.5 text-[11px] font-extrabold text-white tabular-nums">
              <Flame className="h-3 w-3" />
              剩余停留 {wm.remainingBattles} 场战斗
            </span>
          </div>
          <p className="mt-1 text-xs font-medium text-[#78350f]">“{wm.greeting}”</p>

          <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
            {wm.offers.map((offer) => {
              const item = ITEMS[offer.itemId];
              if (!item) return null;
              const qStyle = QUALITY_STYLE[item.quality ?? 'common'];
              // 修复 #24：精确展示一位小数折数（如 7.5折 / 7.8折 / 7折），与实际标价扣款 100% 一致
              const exactDiscount = Math.round((offer.unitPrice / offer.originalUnitPrice) * 100) / 10;
              const discountLabel = Number.isInteger(exactDiscount)
                ? `${exactDiscount}折`
                : `${exactDiscount.toFixed(1)}折`;
              return (
                <div
                  key={offer.offerId}
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-400/70 bg-white px-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded bg-rose-600 px-1 py-0.5 text-[10px] font-extrabold text-white tabular-nums">
                        {discountLabel}
                      </span>
                      <span className={`truncate text-xs font-extrabold ${qStyle.textCls}`}>
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-2 text-[11px] tabular-nums">
                      <span className="font-extrabold text-[#b8332a]">{offer.unitPrice} 铜</span>
                      <span className="text-[#94a3b8] line-through">
                        {offer.originalUnitPrice}
                      </span>
                      <span className="font-semibold text-[#5c4f41]">余 {offer.stock}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={offer.stock <= 0}
                    onClick={() => doBuyFromWanderingMerchant(offer.offerId)}
                    className="shrink-0 rounded-lg bg-[#b8332a] px-2.5 py-1.5 text-xs font-bold text-white active:scale-95 disabled:bg-[#c8beae] disabled:text-[#6d6256]"
                  >
                    {offer.stock > 0 ? '抢购' : '抢空'}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. 城池常驻商铺切换条：道具商 / 兵甲武器商 / 回收旧物 */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: 'general', label: '道具杂货商', icon: Store },
            { id: 'armory', label: '兵甲武器商', icon: Sword },
            { id: 'sell', label: '回收换铜钱', icon: Coins },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = shopTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setShopTab(tab.id)}
              className={`inline-flex items-center justify-center gap-1 rounded-xl border py-2 text-xs font-bold transition ${
                active
                  ? 'border-[#2b221c] bg-[#2b221c] text-[#f4d58d]'
                  : 'border-[#d8c8a8] bg-[#fcf8ee] text-[#3d3227]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* 3A. 道具杂货商（支持 ×1 / ×5 快捷扫货） */}
      {shopTab === 'general' && (
        <div className="grid gap-2 sm:grid-cols-2">
          {generalItems.map((item) => {
            const owned = gameState.inventory[item.id] ?? 0;
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                        {SLOT_TAG[item.category]}
                      </span>
                      <span className="truncate text-sm font-bold text-[#1e1915]">{item.name}</span>
                      <span className="text-[11px] font-semibold text-[#6e5c4a] tabular-nums">
                        (持有 {owned})
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-[#5c4f41]">{item.description}</p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-[#b8332a] tabular-nums">
                    {item.price}铜
                  </span>
                </div>

                <div className="mt-2.5 flex justify-end gap-1.5 border-t border-[#ece0c8] pt-2">
                  <button
                    type="button"
                    onClick={() => doBuyFromShop(item.id, 1)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#2a6f4e] px-3 py-1.5 text-xs font-bold text-white active:scale-95"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" />
                    买 ×1
                  </button>
                  <button
                    type="button"
                    onClick={() => doBuyFromShop(item.id, 5)}
                    className="rounded-lg border border-[#2a6f4e] bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#2a6f4e] active:scale-95 tabular-nums"
                  >
                    扫货 ×5 ({item.price * 5}铜)
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3B. 城池兵甲武器商（随当前城池出售对应档次五槽装备） */}
      {shopTab === 'armory' && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#6e5c4a]">
            当前【{region.name}】铁匠铺供应当地制式兵甲（移师小沛 / 虎牢关 / 许昌可解锁更高阶蓝紫神装！）
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {armoryItems.map((item) => {
              const qStyle = QUALITY_STYLE[item.quality ?? 'common'];
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] px-3 py-2.5 shadow-sm"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                        {SLOT_TAG[item.category]}
                      </span>
                      <QualityBadge quality={item.quality} />
                      <span className={`truncate text-sm font-extrabold ${qStyle.textCls}`}>
                        {item.name}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-[#5c4f41] tabular-nums">
                      {formatStats(item)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => doBuyFromShop(item.id, 1)}
                    className="shrink-0 rounded-lg bg-[#2a6f4e] px-3 py-1.5 text-xs font-bold text-white active:scale-95 tabular-nums"
                  >
                    {item.price} 铜购入
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 3C. 旧装备与物品回收换铜钱（50% 参考价折现） */}
      {shopTab === 'sell' && (
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[#6e5c4a]">
            把淘汰的旧装备或多余物品卖给掌柜回笼铜钱（按市场参考价 50% 即时结算）：
          </p>
          {sellableEntries.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#cbb794] bg-[#fcf8ee] p-5 text-center text-xs text-[#786855]">
              行囊目前没有可出售的多余物品。
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              {sellableEntries.map(({ item, qty }) => {
                const sellUnit = getSellUnitPrice(item.id);
                const qStyle = QUALITY_STYLE[item.quality ?? 'common'];
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#e0d2b6] bg-white px-3 py-2"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                          {SLOT_TAG[item.category]}
                        </span>
                        <span className={`truncate text-xs font-extrabold ${qStyle.textCls}`}>
                          {item.name}
                        </span>
                        <span className="text-[11px] font-bold text-[#6e5c4a] tabular-nums">
                          ×{qty}
                        </span>
                      </div>
                      <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 tabular-nums">
                        <Tag className="h-3 w-3" />
                        回收价 {sellUnit} 铜/件
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => doSellItem(item.id, 1)}
                      className="shrink-0 rounded-lg border border-amber-500 bg-amber-50 px-2.5 py-1.5 text-xs font-bold text-amber-900 active:scale-95"
                    >
                      售出 ×1
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
