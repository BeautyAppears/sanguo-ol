import {
  getListingsWithAlerts,
  ITEMS,
  SKILLS,
  type FraudAlert,
  type ItemCategory,
  type ItemDef,
  type MarketListing,
} from '@sanguo/core';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Siren,
  Sparkles,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { FactionBadge, QualityBadge } from '../components/FactionBadge.js';
import { useGameStore } from '../stores/useGameStore.js';

type MarketFilter = 'all' | 'consumable' | 'material' | 'talisman' | 'skill_book' | 'equipment' | 'risk';

const CATEGORY_TAG: Record<ItemCategory, string> = {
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

/** 提炼商品核心效果标签列表，用于详情弹窗一目了然展示 */
function buildItemEffectHighlights(item: ItemDef): string[] {
  const highlights: string[] = [];
  if (item.revive) highlights.push('令阵亡队友起死回生');
  if (item.healHp) highlights.push(`恢复生命 +${item.healHp}`);
  if (item.healMp) highlights.push(`恢复真气 +${item.healMp}`);
  if (item.captureBonus) {
    highlights.push(`战阵招降成功率额外 +${Math.round(item.captureBonus * 100)}%`);
  }
  if (item.statBonus) {
    for (const [k, v] of Object.entries(item.statBonus)) {
      if (v) highlights.push(`${STAT_LABEL[k] ?? k} +${v}`);
    }
  }
  return highlights;
}

export function MarketPanel() {
  const { gameState, doRefreshMarket, doPurchaseListing, doExposeScam } = useGameStore();
  const [activeFilter, setActiveFilter] = useState<MarketFilter>('all');
  // 点击商品卡片查看详细效果弹窗
  const [inspecting, setInspecting] = useState<{
    listing: MarketListing;
    alert: FraudAlert;
  } | null>(null);
  // 点击购买时的透明二次核对弹窗
  const [confirming, setConfirming] = useState<{
    listing: MarketListing;
    alert: FraudAlert;
  } | null>(null);

  const allEntries = useMemo(
    () => (gameState ? getListingsWithAlerts(gameState.marketListings) : []),
    [gameState],
  );

  if (!gameState) return null;

  const matchCategory = (itemCategory: ItemCategory, alert: FraudAlert, filter: MarketFilter) => {
    if (filter === 'all') return true;
    if (filter === 'risk') return alert.level !== 'safe';
    if (filter === 'equipment') {
      return (
        itemCategory === 'weapon' ||
        itemCategory === 'helmet' ||
        itemCategory === 'armor' ||
        itemCategory === 'bracer' ||
        itemCategory === 'boots'
      );
    }
    return itemCategory === filter;
  };

  const countByFilter = (filter: MarketFilter) =>
    allEntries.filter(({ listing, alert }) => {
      const item = ITEMS[listing.itemId];
      if (!item) return false;
      return matchCategory(item.category, alert, filter);
    }).length;

  const riskCount = allEntries.filter(
    ({ listing, alert }) => alert.level === 'danger' && !listing.exposed && !listing.sold,
  ).length;

  const filterTabs: Array<{ id: MarketFilter; label: string; count: number; alertDot?: boolean }> = [
    { id: 'all', label: '全部', count: allEntries.length },
    { id: 'equipment', label: '五槽装备', count: countByFilter('equipment') },
    { id: 'material', label: '洗髓灵丹', count: countByFilter('material') },
    { id: 'consumable', label: '丹药', count: countByFilter('consumable') },
    { id: 'talisman', label: '招降符', count: countByFilter('talisman') },
    { id: 'skill_book', label: '技能书', count: countByFilter('skill_book') },
    {
      id: 'risk',
      label: '风险预警',
      count: countByFilter('risk'),
      alertDot: riskCount > 0,
    },
  ];

  const visibleEntries = allEntries.filter(({ listing, alert }) => {
    const item = ITEMS[listing.itemId];
    if (!item) return false;
    return matchCategory(item.category, alert, activeFilter);
  });

  const inspectItem = inspecting ? ITEMS[inspecting.listing.itemId] : null;
  const inspectSkill =
    inspectItem?.teachesSkillId ? SKILLS[inspectItem.teachesSkillId] : null;

  return (
    <div className="w-full min-w-0 space-y-3 overflow-x-hidden">
      {/* 一行精简防骗顶栏 + 刷新按钮 */}
      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#d8c8a8] bg-[#fcf8ee] px-3 py-2 shadow-sm">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5">
            <h2 className="font-title shrink-0 text-base text-[#1e1915]">自由集市</h2>
            {gameState.flags.scamMerchantExposed ? (
              <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[11px] font-bold text-emerald-800">
                <ShieldCheck className="h-3 w-3" />
                已打假
              </span>
            ) : (
              <span className="min-w-0 truncate text-xs text-[#6e5c4a]">玩家交易行 · 点商品看效果</span>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={doRefreshMarket}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#c2ae89] bg-[#efe5cf] px-2.5 py-1.5 text-xs font-bold text-[#3d3227] active:scale-95"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          换一批
        </button>
      </div>

      {/* 横向商品分类筛选栏 */}
      <div className="no-scrollbar flex w-full max-w-full gap-1.5 overflow-x-auto pb-0.5">
        {filterTabs.map((tab) => {
          const active = activeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`relative inline-flex shrink-0 items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition tabular-nums ${
                active
                  ? tab.id === 'risk'
                    ? 'border-rose-700 bg-rose-700 text-white'
                    : 'border-[#b8332a] bg-[#b8332a] text-white'
                  : tab.alertDot
                    ? 'border-rose-400 bg-rose-50 text-rose-800'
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

      {/* 超紧凑高信息密度摊位列表（点击整张卡片即可查看商品详细效果） */}
      {visibleEntries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#cbb794] bg-[#fcf8ee] p-6 text-center text-sm text-[#786855]">
          该分类当前暂无摊位，可点击右上角【换一批】刷新集市。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {visibleEntries.map(({ listing, alert }) => {
            const item = ITEMS[listing.itemId];
            if (!item) return null;
            const isDanger = alert.level === 'danger';
            const isDisabled = Boolean(listing.sold || listing.exposed);

            return (
              <div
                key={listing.id}
                role="button"
                tabIndex={0}
                onClick={() => setInspecting({ listing, alert })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setInspecting({ listing, alert });
                  }
                }}
                className={`flex w-full min-w-0 cursor-pointer flex-col justify-between overflow-hidden rounded-xl border-2 px-3 py-2.5 text-left shadow-sm transition active:scale-[0.99] ${
                  listing.exposed
                    ? 'border-emerald-400/60 bg-emerald-50/70 opacity-75'
                    : isDanger
                      ? 'border-rose-600 bg-rose-50/95 hover:bg-rose-50'
                      : 'border-[#d8c8a8] bg-[#fcf8ee] hover:border-[#b8332a]/60'
                } ${listing.sold ? 'opacity-60' : ''}`}
              >
                {/* 第一行：真实货物 + 实得数量 + 总价 */}
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded bg-[#efe3c8] px-1.5 py-0.5 text-[10px] font-bold text-[#6e3b12]">
                        {CATEGORY_TAG[item.category]}
                      </span>
                      {item.equipSlot && item.quality && <QualityBadge quality={item.quality} />}
                      <span className="truncate text-sm font-bold text-[#1e1915]">
                        {item.name}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-xs font-extrabold tabular-nums ${
                          isDanger
                            ? 'bg-rose-700 text-white'
                            : 'bg-[#2b221c] text-[#f4d58d]'
                        }`}
                      >
                        实得 ×{alert.actualQuantity}
                      </span>
                    </div>

                    {/* 第二行：摊位招牌 */}
                    <p
                      className={`mt-1 truncate text-xs ${
                        isDanger ? 'font-bold text-rose-800' : 'text-[#5c4f41]'
                      }`}
                      title={listing.title}
                    >
                      招牌：{listing.title}
                    </p>
                  </div>

                  {/* 右侧价格区 */}
                  <div className="shrink-0 text-right tabular-nums">
                    <div className="text-base font-extrabold leading-tight text-[#b8332a]">
                      {listing.totalPrice}
                      <span className="ml-0.5 text-[11px] font-bold">铜</span>
                    </div>
                    <div
                      className={`text-[11px] font-bold ${
                        isDanger ? 'text-rose-700' : 'text-[#2a6f4e]'
                      }`}
                    >
                      单价 {alert.unitPrice}
                    </div>
                  </div>
                </div>

                {/* 危险摊位防骗警报（允许自然换行，既不撑破卡片宽度又能看清完整提示） */}
                {isDanger && !listing.exposed && (
                  <div className="mt-1.5 flex items-start gap-1.5 rounded-lg bg-rose-700 px-2 py-1 text-[11px] font-bold leading-snug text-white">
                    <Siren className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="min-w-0 break-words">{alert.reasons[0]}</span>
                  </div>
                )}

                {/* 底部信息与操作按钮 */}
                <div className="mt-2 flex items-center justify-between gap-2 border-t border-[#e7dbc2] pt-1.5">
                  <div className="flex min-w-0 items-center gap-1.5 text-[11px] text-[#6e5c4a]">
                    <span className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-[#8c5a2b]">
                      <Info className="h-3 w-3" />
                      看效果
                    </span>
                    <span className="text-[#c5b393]">·</span>
                    <span className="truncate">{listing.sellerName}</span>
                    {!isDanger && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-bold text-emerald-700">
                        <CheckCircle2 className="h-3 w-3" />
                        实核
                      </span>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {listing.exposed ? (
                      <span className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-bold text-white">
                        已查封
                      </span>
                    ) : listing.sold ? (
                      <span className="rounded bg-[#c8beae] px-2 py-1 text-[11px] font-bold text-[#53483e]">
                        已售罄
                      </span>
                    ) : (
                      <>
                        {listing.isScamEasterEgg && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              doExposeScam(listing.id);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-rose-700 px-2.5 py-1 text-xs font-bold text-white active:scale-95"
                          >
                            <AlertTriangle className="h-3.5 w-3.5" />
                            揭穿！
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={isDisabled}
                          onClick={(e) => {
                            e.stopPropagation();
                            setConfirming({ listing, alert });
                          }}
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold active:scale-95 ${
                            isDanger
                              ? 'border border-rose-400 bg-white text-rose-700'
                              : 'bg-[#2a6f4e] text-white'
                          }`}
                        >
                          <ShoppingBag className="h-3.5 w-3.5" />
                          购买
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 商品详细效果查看弹窗（点击任意摊位卡片弹出） */}
      {inspecting && inspectItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          onClick={() => setInspecting(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#fcf8ee] p-5 text-[#1e1915] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded bg-[#efe3c8] px-2 py-0.5 text-xs font-bold text-[#6e3b12]">
                    {CATEGORY_TAG[inspectItem.category]}
                  </span>
                  <h3 className="font-title text-lg text-[#1e1915]">{inspectItem.name}</h3>
                </div>
                <p className="mt-1 text-xs text-[#6e5c4a]">
                  摊主：{inspecting.listing.sellerName} · 市场参考价 {inspectItem.price} 铜/件
                </p>
              </div>
              <button
                type="button"
                aria-label="关闭详情"
                onClick={() => setInspecting(null)}
                className="rounded-lg p-1 text-[#6e5c4a] hover:bg-[#efe5cf]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* 道具说明与核心数值效果 */}
            <div className="mt-3 rounded-xl border border-[#dfd0b3] bg-white p-3.5">
              <p className="text-sm leading-relaxed text-[#2b241e]">{inspectItem.description}</p>

              {buildItemEffectHighlights(inspectItem).length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {buildItemEffectHighlights(inspectItem).map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800"
                    >
                      <Sparkles className="h-3 w-3" />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* 若为技能书，直接展开对应技能的完整实战规则 */}
              {inspectSkill && (
                <div className="mt-3 rounded-xl border border-[#e3c999] bg-[#fdf4df] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      {inspectSkill.faction && <FactionBadge faction={inspectSkill.faction} />}
                      <span className="text-sm font-extrabold text-[#5c3d15]">
                        习得绝技：【{inspectSkill.name}】
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#7a542e] tabular-nums">
                      消耗 {inspectSkill.mpCost} 真气 · 冷却 {inspectSkill.cooldown} 回合
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#4a351e]">
                    {inspectSkill.description}
                  </p>
                  {inspectSkill.interruptTags && (
                    <p className="mt-1 text-xs font-bold text-[#b8332a]">
                      ★ 破招特性：可精准打断 BOSS 蓄力大招！
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* 本摊位报价透明核验 */}
            <div className="mt-3 rounded-xl border border-[#e0d2b6] bg-[#f7efdc] p-3 text-xs tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#5c4f41]">当前摊位招牌</span>
                <span className="max-w-[65%] truncate font-bold text-[#1e1915]">
                  {inspecting.listing.title}
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-[#5c4f41]">实得数量 / 折算单价</span>
                <span
                  className={`font-extrabold ${
                    inspecting.alert.level === 'danger' ? 'text-rose-700' : 'text-[#2a6f4e]'
                  }`}
                >
                  ×{inspecting.alert.actualQuantity} 件（单价 {inspecting.alert.unitPrice} 铜）
                </span>
              </div>
              <div className="mt-1.5 flex justify-between">
                <span className="text-[#5c4f41]">摊位总价</span>
                <span className="text-sm font-extrabold text-[#b8332a]">
                  {inspecting.listing.totalPrice} 铜钱
                </span>
              </div>
            </div>

            {inspecting.alert.level === 'danger' && !inspecting.listing.exposed && (
              <div className="mt-3 rounded-xl border border-rose-300 bg-rose-100 p-2.5 text-xs font-bold text-rose-900">
                {inspecting.alert.reasons.map((r) => (
                  <p key={r}>⚠ {r}</p>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setInspecting(null)}
                className="flex-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-bold text-[#3d3227]"
              >
                关闭
              </button>
              {!inspecting.listing.sold && !inspecting.listing.exposed && (
                <>
                  {inspecting.listing.isScamEasterEgg && (
                    <button
                      type="button"
                      onClick={() => {
                        const id = inspecting.listing.id;
                        setInspecting(null);
                        doExposeScam(id);
                      }}
                      className="flex-1 rounded-xl bg-rose-700 py-2.5 text-sm font-bold text-white"
                    >
                      当众揭穿！
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      const target = inspecting;
                      setInspecting(null);
                      setConfirming(target);
                    }}
                    className={`flex-1 rounded-xl py-2.5 text-sm font-bold text-white ${
                      inspecting.alert.level === 'danger' ? 'bg-rose-800' : 'bg-[#2a6f4e]'
                    }`}
                  >
                    核对购买
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 防骗透明二次核对弹窗 */}
      {confirming && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="w-full max-w-md rounded-2xl border-2 border-[#c68b2c] bg-[#fcf8ee] p-5 text-[#1e1915] shadow-2xl">
            <h3 className="font-title text-lg text-[#1e1915]">
              {confirming.alert.level === 'danger'
                ? '⚠ 高危交易二次核对！'
                : '交易数量与单价核对'}
            </h3>
            <p className="mt-1 text-xs text-[#6e5c4a]">
              摊位招牌：{confirming.listing.title}
            </p>
            <p className="mt-1 text-xs text-[#3d3227]">
              道具功效：{ITEMS[confirming.listing.itemId]?.description}
            </p>

            {confirming.alert.level === 'danger' && (
              <div className="mt-3 rounded-xl border border-rose-300 bg-rose-100 p-3 text-xs font-bold leading-relaxed text-rose-900">
                {confirming.alert.reasons.map((r) => (
                  <p key={r}>· {r}</p>
                ))}
                <p className="mt-1 text-rose-700">
                  强烈建议取消交易，点击摊位上的【揭穿！】惩治黑心摊主！
                </p>
              </div>
            )}

            <div className="mt-3.5 space-y-2 rounded-xl border border-[#dfd0b3] bg-white p-3.5 text-sm tabular-nums">
              <div className="flex justify-between">
                <span className="text-[#5c4f41]">实得道具</span>
                <span className="font-bold">{ITEMS[confirming.listing.itemId]?.name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5c4f41]">实得数量</span>
                <span
                  className={`text-base font-extrabold ${
                    confirming.alert.level === 'danger' ? 'text-rose-700' : 'text-[#1e1915]'
                  }`}
                >
                  {confirming.alert.actualQuantity} 件
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#5c4f41]">折算单价</span>
                <span className="font-bold">
                  {confirming.alert.unitPrice} 铜/件（市价 {confirming.alert.referenceUnitPrice}）
                </span>
              </div>
              <div className="flex justify-between border-t border-[#ece2cd] pt-2">
                <span className="font-bold text-[#1e1915]">实付总价</span>
                <span className="text-base font-extrabold text-[#b8332a]">
                  {confirming.listing.totalPrice} 铜钱
                </span>
              </div>
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirming(null)}
                className="flex-1 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-bold text-[#3d3227]"
              >
                算了，不买
              </button>
              <button
                type="button"
                onClick={() => {
                  doPurchaseListing(confirming.listing.id);
                  setConfirming(null);
                }}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold text-white ${
                  confirming.alert.level === 'danger' ? 'bg-rose-700' : 'bg-[#2a6f4e]'
                }`}
              >
                确认无误，付款
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
