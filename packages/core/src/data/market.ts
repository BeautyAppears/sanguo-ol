import type { MarketListing } from '../types/index.js';

interface ListingBlueprint {
  sellerName: string;
  title: string;
  itemId: string;
  quantity: number;
  /** 相对参考价的倍率 */
  priceRatio: number;
}

const FAIR_BLUEPRINTS: ListingBlueprint[] = [
  { sellerName: '洛阳药铺掌柜', title: '地道金疮药×5（明码标价）', itemId: 'jin_chuang_yao', quantity: 5, priceRatio: 0.92 },
  { sellerName: '云游道人', title: '初级招降符×4 良心价', itemId: 'chu_ji_zhao_xiang_fu', quantity: 4, priceRatio: 0.95 },
  { sellerName: '炼丹道长', title: '秘炼洗髓丹×2 升品必备', itemId: 'xi_sui_dan', quantity: 2, priceRatio: 0.95 },
  { sellerName: '江东货郎', title: '大还丹×2 应急保命', itemId: 'da_huan_dan', quantity: 2, priceRatio: 0.96 },
  { sellerName: '青囊药徒', title: '还魂散×2 战阵救命药', itemId: 'huan_hun_san', quantity: 2, priceRatio: 0.95 },
  { sellerName: '天师府弟子', title: '玄光招降符×2 名将克星', itemId: 'zhong_ji_zhao_xiang_fu', quantity: 2, priceRatio: 1.0 },
  { sellerName: '白马书生', title: '《舍命一击秘卷》×1 孤本', itemId: 'book_she_ming', quantity: 1, priceRatio: 1.0 },
  { sellerName: '赤壁老卒', title: '《火烧燎原残卷》×1', itemId: 'book_huo_shao', quantity: 1, priceRatio: 1.0 },
  { sellerName: '许昌典籍商', title: '《封言秘术》×1 断大必备', itemId: 'book_chen_mo', quantity: 1, priceRatio: 0.95 },
  { sellerName: '隐世方士', title: '《画地成牢符录》×1', itemId: 'book_hua_di', quantity: 1, priceRatio: 1.0 },
  { sellerName: '杏林居士', title: '《青囊回春诀》×1', itemId: 'book_hui_chun', quantity: 1, priceRatio: 0.95 },
  { sellerName: '铁匠老王', title: '百炼青铜刀×1 刚出炉', itemId: 'weapon_bronze_blade', quantity: 1, priceRatio: 0.95 },
  { sellerName: '江夏巧匠', title: '玄羽清风扇×1 轻盈趁手', itemId: 'weapon_feather_fan', quantity: 1, priceRatio: 1.0 },
  { sellerName: '许昌冠帽铺', title: '赤缨精铁盔×1 凝气护头', itemId: 'helmet_crimson_helm', quantity: 1, priceRatio: 0.96 },
  { sellerName: '幽州甲坊', title: '鱼鳞锁子甲×1 护心良品', itemId: 'armor_iron_vest', quantity: 1, priceRatio: 0.95 },
  { sellerName: '徐州铁坊', title: '玄铁龙纹腕×1 攻防双加', itemId: 'bracer_dragon_iron', quantity: 1, priceRatio: 0.95 },
  { sellerName: '关中皮靴匠', title: '追风皮靴×1 抢先手断大', itemId: 'boots_wind_leather', quantity: 1, priceRatio: 0.96 },
  { sellerName: '常山兵坊', title: '亮银龙胆枪×1 罕见名兵', itemId: 'weapon_silver_spear', quantity: 1, priceRatio: 1.0 },
];

/** 专门致敬当年“标题少了一个数量级被坑50块”的青春彩蛋黑心摊位 */
export function createScamEasterEggListing(refreshSeed: number): MarketListing {
  return {
    id: `scam_easter_egg_${refreshSeed}`,
    sellerName: '黑心摊主·钱多宝',
    // 故意用“×100”标题误导，实际数量栏只有 10，且总价 500 铜钱（单价 50，远超参考价 25）
    title: '【急退游甩卖】精炼金疮药×100 亏本处理！',
    itemId: 'jin_chuang_yao',
    quantity: 10,
    totalPrice: 500,
    isScamEasterEgg: true,
    sold: false,
    exposed: false,
  };
}

/** 生成当前一批集市动态摊位 */
export function generateMarketListings(
  itemPrices: Record<string, number>,
  refreshCount: number,
  includeScamEasterEgg: boolean,
): MarketListing[] {
  const listings: MarketListing[] = [];

  if (includeScamEasterEgg) {
    listings.push(createScamEasterEggListing(refreshCount));
  }

  // 每次精选 12 个覆盖全品类的诚实摊位，并始终保底包含洗髓丹方便养成体验
  const total = FAIR_BLUEPRINTS.length;
  const start = (refreshCount * 4) % total;
  const picked: ListingBlueprint[] = [];
  const usedIds = new Set<string>();
  const pillBp = FAIR_BLUEPRINTS.find((b) => b.itemId === 'xi_sui_dan');
  if (pillBp) {
    picked.push(pillBp);
    usedIds.add(pillBp.itemId);
  }
  for (let i = 0; i < total && picked.length < 12; i += 1) {
    const bp = FAIR_BLUEPRINTS[(start + i) % total];
    if (usedIds.has(bp.itemId)) continue;
    picked.push(bp);
    usedIds.add(bp.itemId);
  }
  picked.forEach((bp, i) => {
    const refPrice = itemPrices[bp.itemId] ?? 50;
    const totalPrice = Math.max(10, Math.round(refPrice * bp.quantity * bp.priceRatio));
    listings.push({
      id: `listing_${refreshCount}_${i}_${bp.itemId}`,
      sellerName: bp.sellerName,
      title: bp.title,
      itemId: bp.itemId,
      quantity: bp.quantity,
      totalPrice,
      sold: false,
    });
  });

  return listings;
}
