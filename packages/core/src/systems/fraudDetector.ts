import { getItemDef } from '../data/items.js';
import type { FraudAlert, MarketListing } from '../types/index.js';

/**
 * 从摊位标题中提取商家“声称”的数量（例如：×100、x100、*100、100个、100颗、100瓶）
 * 专门用于识别标题党少一个数量级的常见骗局。
 */
export function parseDeclaredQuantity(title: string): number | undefined {
  const patterns = [
    /[×xX*]\s*(\d{1,5})/,
    /(\d{1,5})\s*(?:个|颗|瓶|张|本|份|枚|组)/,
  ];
  for (const regex of patterns) {
    const match = title.match(regex);
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) {
        return parsed;
      }
    }
  }
  return undefined;
}

/**
 * 集市防骗检测引擎：比对标题声称数量与实际数量、以及单价与参考均价
 */
export function evaluateListingFraud(listing: MarketListing): FraudAlert {
  const item = getItemDef(listing.itemId);
  const actualQuantity = Math.max(1, listing.quantity);
  const unitPrice = Math.round((listing.totalPrice / actualQuantity) * 10) / 10;
  const referenceUnitPrice = item.price;
  const declaredQuantity = parseDeclaredQuantity(listing.title);
  const reasons: string[] = [];
  let level: FraudAlert['level'] = 'safe';

  if (declaredQuantity !== undefined && declaredQuantity > actualQuantity) {
    const ratio = Math.round((declaredQuantity / actualQuantity) * 10) / 10;
    level = 'danger';
    reasons.push(
      `标题声称「${declaredQuantity}」件，但货架实际仅有「${actualQuantity}」件（缩水 ${ratio} 倍，疑似标题党欺诈！）`,
    );
  }

  if (unitPrice >= referenceUnitPrice * 1.6) {
    level = 'danger';
    reasons.push(
      `折算单价 ${unitPrice} 铜钱/件，远高于市场参考价（${referenceUnitPrice} 铜钱/件）！`,
    );
  } else if (unitPrice >= referenceUnitPrice * 1.25 && level === 'safe') {
    level = 'warning';
    reasons.push(
      `单价略高于参考均价（参考 ${referenceUnitPrice} 铜钱/件），购买前请留意。`,
    );
  }

  return {
    level,
    declaredQuantity,
    actualQuantity,
    unitPrice,
    referenceUnitPrice,
    reasons,
  };
}
