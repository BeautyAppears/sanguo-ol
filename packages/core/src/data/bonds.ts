import type { BaseStats, Faction, QualityTier, RosterUnit } from '../types/index.js';
import { UNIT_TEMPLATES } from './units.js';

export const MAX_UNIT_STAR = 5;

/** 每个角色（含 4 主角职业与名将随从）不可被技能书替换顶替的本命专属绝技 */
export function getLockedSignatureSkills(unit: Pick<RosterUnit, 'isHero' | 'heroClassId' | 'templateId' | 'skillIds'>): string[] {
  if (unit.isHero) {
    switch (unit.heroClassId) {
      case 'warrior':
        return ['she_ming_yi_ji'];
      case 'strategist':
        return ['huo_shao_liao_yuan'];
      case 'healer':
        return ['hui_chun_shu', 'qing_nang_ji_shi'];
      case 'ranger':
        return ['hua_di_cheng_lao'];
      default:
        return [];
    }
  }
  const tpl = UNIT_TEMPLATES[unit.templateId];
  const primary = tpl?.skillIds.find((id) => id !== 'basic_attack');
  return primary ? [primary] : [];
}

/** 单个星级提升的全属性倍率（每星 +6% 血/气/攻/防，+2% 速度，5星最高 +30% / +10%） */
export function getStarStatMultiplier(star?: number): { main: number; spd: number } {
  const safe = Math.max(0, Math.min(MAX_UNIT_STAR, Math.floor(star ?? 0)));
  return {
    main: 1 + safe * 0.06,
    spd: 1 + safe * 0.02,
  };
}

/** 计算遣散一名随从可返还的资源（按品质、等级与已融合星级计算，彻底告别仓管浪费） */
export function calcDismissRewards(unit: Pick<RosterUnit, 'quality' | 'level' | 'star'>): {
  gold: number;
  pages: number;
  pills: number;
} {
  const baseByQuality: Record<QualityTier, { gold: number; lvGold: number; pages: number; pills: number }> = {
    common: { gold: 60, lvGold: 8, pages: 1, pills: 0 },
    fine: { gold: 110, lvGold: 10, pages: 2, pills: 1 },
    rare: { gold: 180, lvGold: 12, pages: 3, pills: 1 },
    epic: { gold: 300, lvGold: 15, pages: 4, pills: 2 },
    legendary: { gold: 500, lvGold: 18, pages: 6, pills: 3 },
  };
  const cfg = baseByQuality[unit.quality ?? 'common'] ?? baseByQuality.common;
  const starBonus = Math.max(0, Math.floor(unit.star ?? 0));
  return {
    gold: cfg.gold + Math.max(1, unit.level) * cfg.lvGold + starBonus * 100,
    pages: cfg.pages + starBonus * 2,
    pills: cfg.pills + starBonus,
  };
}

export interface BondStatPct {
  maxHp?: number;
  maxMp?: number;
  atk?: number;
  def?: number;
  spd?: number;
}

export interface ActiveBondInfo {
  id: string;
  name: string;
  category: 'faction' | 'hero';
  summary: string;
  bonusPct: BondStatPct;
}

export interface HeroBondDef {
  id: string;
  name: string;
  requirementText: string;
  summary: string;
  bonusPct: BondStatPct;
  check: (party: RosterUnit[]) => boolean;
}

const hasTpl = (party: RosterUnit[], templateId: string) =>
  party.some((u) => u.templateId === templateId);

/** 经典三国名将情缘羁绊库（同时上阵即全队激活） */
export const HERO_BONDS: HeroBondDef[] = [
  {
    id: 'bond_twin_bandits',
    name: '绿林双侠',
    requirementText: '疾风 + 影刃 同阵',
    summary: '全队速度 +8%、攻击 +10%',
    bonusPct: { spd: 0.08, atk: 0.1 },
    check: (p) => hasTpl(p, 'bandit_alpha') && hasTpl(p, 'bandit_beta'),
  },
  {
    id: 'bond_shu_dragons',
    name: '蜀汉龙虎',
    requirementText: '赵云 + 关平 同阵',
    summary: '全队攻击 +14%、生命 +12%',
    bonusPct: { atk: 0.14, maxHp: 0.12 },
    check: (p) => hasTpl(p, 'unit_zhaoyun') && hasTpl(p, 'shu_guanping'),
  },
  {
    id: 'bond_wolong_zhaoyun',
    name: '卧龙护驾',
    requirementText: '卧龙 + 赵云 同阵',
    summary: '全队真气 +20%、攻击 +12%、防御 +10%',
    bonusPct: { maxMp: 0.2, atk: 0.12, def: 0.1 },
    check: (p) => hasTpl(p, 'unit_wolong') && hasTpl(p, 'unit_zhaoyun'),
  },
  {
    id: 'bond_chibi_duel',
    name: '赤壁双雄',
    requirementText: '卧龙 + 周瑜 同阵',
    summary: '全队攻击 +16%、速度 +8%',
    bonusPct: { atk: 0.16, spd: 0.08 },
    check: (p) => hasTpl(p, 'unit_wolong') && hasTpl(p, 'unit_zhouyu'),
  },
  {
    id: 'bond_wu_fire',
    name: '江东火策',
    requirementText: '周瑜 + 江东火计师 同阵',
    summary: '全队攻击 +14%、真气 +15%',
    bonusPct: { atk: 0.14, maxMp: 0.15 },
    check: (p) => hasTpl(p, 'unit_zhouyu') && hasTpl(p, 'wu_lubo'),
  },
  {
    id: 'bond_iron_advisor',
    name: '铁壁谋阵',
    requirementText: '高顺 + 荀攸 同阵',
    summary: '全队防御 +18%、生命 +14%',
    bonusPct: { def: 0.18, maxHp: 0.14 },
    check: (p) => hasTpl(p, 'unit_gaoshun') && hasTpl(p, 'wei_xunyou'),
  },
  {
    id: 'bond_healer_vanguard',
    name: '医武相济',
    requirementText: '医仙/药童 + 猛将/高顺/关平/赵云 同阵',
    summary: '全队生命 +10%、防御 +8%',
    bonusPct: { maxHp: 0.1, def: 0.08 },
    check: (p) =>
      p.some((u) => u.heroClassId === 'healer' || u.templateId === 'qingnang_acolyte') &&
      p.some(
        (u) =>
          u.heroClassId === 'warrior' ||
          u.templateId === 'unit_gaoshun' ||
          u.templateId === 'shu_guanping' ||
          u.templateId === 'unit_zhaoyun',
      ),
  },
];

const FACTION_BOND_META: Record<
  Faction,
  { name: string; tiers: Record<2 | 3 | 4, { summary: string; bonusPct: BondStatPct }> }
> = {
  wei: {
    name: '魏武谋略',
    tiers: {
      2: { summary: '真气 +12%、防御 +8%', bonusPct: { maxMp: 0.12, def: 0.08 } },
      3: { summary: '真气 +22%、防御 +15%', bonusPct: { maxMp: 0.22, def: 0.15 } },
      4: { summary: '真气 +32%、防御 +22%', bonusPct: { maxMp: 0.32, def: 0.22 } },
    },
  },
  shu: {
    name: '蜀汉忠义',
    tiers: {
      2: { summary: '攻击 +8%、生命 +8%', bonusPct: { atk: 0.08, maxHp: 0.08 } },
      3: { summary: '攻击 +15%、生命 +14%', bonusPct: { atk: 0.15, maxHp: 0.14 } },
      4: { summary: '攻击 +24%、生命 +22%', bonusPct: { atk: 0.24, maxHp: 0.22 } },
    },
  },
  wu: {
    name: '东吴水火',
    tiers: {
      2: { summary: '攻击 +10%、速度 +4%', bonusPct: { atk: 0.1, spd: 0.04 } },
      3: { summary: '攻击 +18%、速度 +7%', bonusPct: { atk: 0.18, spd: 0.07 } },
      4: { summary: '攻击 +26%、速度 +10%', bonusPct: { atk: 0.26, spd: 0.1 } },
    },
  },
  qun: {
    name: '群雄逐鹿',
    tiers: {
      2: { summary: '生命 +10%、速度 +5%', bonusPct: { maxHp: 0.1, spd: 0.05 } },
      3: { summary: '生命 +18%、速度 +8%', bonusPct: { maxHp: 0.18, spd: 0.08 } },
      4: { summary: '生命 +28%、速度 +12%', bonusPct: { maxHp: 0.28, spd: 0.12 } },
    },
  },
};

/** 汇总当前出战 1~4 人队列所激活的全部阵营共鸣与名将情缘羁绊 */
export function computeActivePartyBonds(partyUnits: RosterUnit[]): {
  bonds: ActiveBondInfo[];
  totalPct: Required<BondStatPct>;
} {
  const bonds: ActiveBondInfo[] = [];
  const factionCount: Record<Faction, number> = { wei: 0, shu: 0, wu: 0, qun: 0 };
  for (const u of partyUnits) {
    if (u.faction in factionCount) {
      factionCount[u.faction] += 1;
    }
  }

  for (const faction of ['wei', 'shu', 'wu', 'qun'] as Faction[]) {
    const count = factionCount[faction];
    if (count >= 2) {
      const tierKey = (count >= 4 ? 4 : count) as 2 | 3 | 4;
      const meta = FACTION_BOND_META[faction];
      const tier = meta.tiers[tierKey];
      bonds.push({
        id: `faction_${faction}_${tierKey}`,
        name: `${meta.name} (${tierKey}人)`,
        category: 'faction',
        summary: tier.summary,
        bonusPct: tier.bonusPct,
      });
    }
  }

  for (const hb of HERO_BONDS) {
    if (hb.check(partyUnits)) {
      bonds.push({
        id: hb.id,
        name: hb.name,
        category: 'hero',
        summary: hb.summary,
        bonusPct: hb.bonusPct,
      });
    }
  }

  const totalPct: Required<BondStatPct> = { maxHp: 0, maxMp: 0, atk: 0, def: 0, spd: 0 };
  for (const b of bonds) {
    totalPct.maxHp += b.bonusPct.maxHp ?? 0;
    totalPct.maxMp += b.bonusPct.maxMp ?? 0;
    totalPct.atk += b.bonusPct.atk ?? 0;
    totalPct.def += b.bonusPct.def ?? 0;
    totalPct.spd += b.bonusPct.spd ?? 0;
  }

  return { bonds, totalPct };
}

/** 所有可收录入【群雄名将谱】的随从模板清单（含奇遇赠送与野外可招降） */
export const CODEX_UNIT_IDS: string[] = Object.values(UNIT_TEMPLATES)
  .filter((tpl) => !tpl.isBoss && (tpl.capturable || tpl.id === 'bandit_alpha' || tpl.id === 'bandit_beta'))
  .map((tpl) => tpl.id);

/** 计算【群雄名将谱】已点亮数量与全队常驻属性百分比（每收服 1 位 +1.5% 生/攻/防） */
export function computeCodexBonus(unlockedCodexIds?: string[]): {
  unlockedCount: number;
  totalCount: number;
  hpAtkDefPct: number;
} {
  const validSet = new Set(CODEX_UNIT_IDS);
  const unique = new Set((unlockedCodexIds ?? []).filter((id) => validSet.has(id)));
  const unlockedCount = unique.size;
  return {
    unlockedCount,
    totalCount: CODEX_UNIT_IDS.length,
    hpAtkDefPct: Math.round(unlockedCount * 15) / 1000,
  };
}

/** 将百分比增益安全应用到基础五维属性上 */
export function applyPercentBonusToStats(stats: BaseStats, pct: BondStatPct): void {
  if (pct.maxHp) stats.maxHp = Math.round(stats.maxHp * (1 + pct.maxHp));
  if (pct.maxMp) stats.maxMp = Math.round(stats.maxMp * (1 + pct.maxMp));
  if (pct.atk) stats.atk = Math.round(stats.atk * (1 + pct.atk));
  if (pct.def) stats.def = Math.round(stats.def * (1 + pct.def));
  if (pct.spd) stats.spd = Math.round(stats.spd * (1 + pct.spd));
}
