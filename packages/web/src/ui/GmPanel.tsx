import {
  ALL_STAGES,
  CODEX_UNIT_IDS,
  computeUnitStatsInGame,
  instantiateFollower,
  ITEMS,
  MAX_PARTY_SIZE,
  REGIONS,
  rollWanderingMerchant,
  type GameState,
  type RegionId,
} from '@sanguo/core';
import {
  ArrowLeft,
  Compass,
  Coins,
  Flame,
  HeartPulse,
  Sparkles,
  Swords,
  Trophy,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { useState } from 'react';
import { useGameStore } from '../stores/useGameStore.js';

const GM_RECRUIT_CANDIDATES = [
  { id: 'unit_zhaoyun', label: '赵云（蜀）' },
  { id: 'unit_wolong', label: '卧龙（蜀）' },
  { id: 'unit_zhouyu', label: '周瑜（吴）' },
  { id: 'unit_gaoshun', label: '高顺（群）' },
  { id: 'wei_xunyou', label: '荀攸（魏）' },
  { id: 'shu_guanping', label: '关平（蜀）' },
  { id: 'wu_lubo', label: '江东火计师（吴）' },
  { id: 'qun_jushu', label: '诡道奇士（群）' },
  { id: 'qingnang_acolyte', label: '青囊药童（群）' },
  { id: 'bandit_alpha', label: '疾风盗贼（群）' },
  { id: 'bandit_beta', label: '影刃盗贼（群）' },
];

interface GmPanelProps {
  onBack: () => void;
}

/**
 * GM 测试控制台：覆盖资源发放、满级神品、重伤/残血模拟、极品天命名将发卡、
 * 章节跳关、爬塔跳层、声望光环、游商召唤与奇遇触发，方便全场景高效验证。
 */
export function GmPanel({ onBack }: GmPanelProps) {
  const { gameState, applyGmMutation, doTriggerRoamingEncounter, openStory } = useGameStore();
  const [withLegendaryTrait, setWithLegendaryTrait] = useState(true);

  if (!gameState) return null;

  const cloneState = (gs: GameState): GameState => structuredClone(gs);

  const addGold = (amount: number) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.gold += amount;
      return next;
    }, `已发放 ${amount.toLocaleString()} 铜钱！`);

  const addYuanbao = (amount: number) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.yuanbao = (next.yuanbao ?? 0) + amount;
      return next;
    }, `已发放 ${amount.toLocaleString()} 元宝！`);

  const addAllSupplies = () =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      const bundle: Record<string, number> = {
        jin_chuang_yao: 20,
        qing_xin_dan: 20,
        da_huan_dan: 20,
        huan_hun_san: 15,
        yu_lu_hui_chun: 15,
        jiu_zhuan_jin_dan: 15,
        tai_yi_qun_xian: 15,
        xi_sui_dan: 50,
        wu_xue_can_ye: 120,
        xuan_tie_shi: 100,
        chu_ji_zhao_xiang_fu: 20,
        zhong_ji_zhao_xiang_fu: 20,
      };
      for (const [id, qty] of Object.entries(bundle)) {
        if (ITEMS[id]) {
          next.inventory[id] = (next.inventory[id] ?? 0) + qty;
        }
      }
      return next;
    }, '全套丹药(含清心解毒丹)、玄铁精石(+100)、洗髓丹(+50)与残页(+120)已入袋！');

  const addTopGearAndBooks = () =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      for (const item of Object.values(ITEMS)) {
        if (item.category === 'skill_book' || item.quality === 'legendary' || item.quality === 'epic') {
          next.inventory[item.id] = (next.inventory[item.id] ?? 0) + 2;
        }
      }
      return next;
    }, '全套紫/金神装与全部技能秘卷各 +2 已发至行囊！');

  const levelUpParty = (targetOrDelta: { delta?: number; setTo?: number }) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      for (const unit of next.roster) {
        if (!next.partyIds.includes(unit.uid)) continue;
        unit.level = targetOrDelta.setTo
          ? Math.max(unit.level, targetOrDelta.setTo)
          : Math.min(50, unit.level + (targetOrDelta.delta ?? 5));
        const st = computeUnitStatsInGame(next, unit);
        unit.hp = st.maxHp;
        unit.mp = st.maxMp;
      }
      return next;
    }, targetOrDelta.setTo ? `出战全队已升至 Lv.${targetOrDelta.setTo} 并回满血气！` : `出战全队等级 +${targetOrDelta.delta ?? 5} 并回满血气！`);

  const maxPartyQuality = () =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      for (const unit of next.roster) {
        if (!next.partyIds.includes(unit.uid)) continue;
        unit.quality = 'legendary';
        const st = computeUnitStatsInGame(next, unit);
        unit.hp = st.maxHp;
        unit.mp = st.maxMp;
      }
      return next;
    }, '出战全队已全部晋升绝世【神品】（4 主动技能槽 + 无双被动）！');

  const setPartyVitals = (mode: 'full' | 'half' | 'injured') =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      for (const unit of next.roster) {
        if (!next.partyIds.includes(unit.uid)) continue;
        const st = computeUnitStatsInGame(next, unit);
        if (mode === 'full') {
          unit.hp = st.maxHp;
          unit.mp = st.maxMp;
        } else if (mode === 'half') {
          unit.hp = Math.max(2, Math.round(st.maxHp * 0.5));
          unit.mp = Math.round(st.maxMp * 0.45);
        } else {
          unit.hp = 1;
          unit.mp = 0;
        }
      }
      return next;
    }, mode === 'full' ? '全队已满血满气！' : mode === 'half' ? '已模拟全队半血损耗状态！' : '已模拟全队重伤(1血)状态！');

  const recruitUnit = (templateId: string) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      const hero = next.roster.find((u) => u.isHero);
      const lv = hero?.level ?? 1;
      const traitId = withLegendaryTrait ? 'destiny_prodigy' : 'qi_flow';
      const unit = instantiateFollower(templateId, lv, 'GM 赐将', undefined, traitId);
      next.roster.push(unit);
      next.unlockedCodexIds = next.unlockedCodexIds ?? [];
      if (!next.unlockedCodexIds.includes(templateId)) {
        next.unlockedCodexIds.push(templateId);
      }
      if (next.partyIds.length < MAX_PARTY_SIZE) {
        next.partyIds.push(unit.uid);
      }
      const st = computeUnitStatsInGame(next, unit);
      unit.hp = st.maxHp;
      unit.mp = st.maxMp;
      return next;
    }, `已将名将【${GM_RECRUIT_CANDIDATES.find((c) => c.id === templateId)?.label ?? templateId}】（${withLegendaryTrait ? '金色·天命奇才' : '紫色·生生不息'}）加入名册！`);

  const unlockAllCodex = () =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.unlockedCodexIds = [...CODEX_UNIT_IDS];
      return next;
    }, `已点亮全部 ${CODEX_UNIT_IDS.length} 位群雄名将谱图鉴！`);

  const unlockChaptersUpTo = (maxChapter: number, moveToRegion: RegionId) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      const clearedSet = new Set(next.clearedStageIds);
      for (const st of ALL_STAGES) {
        if (st.chapter < maxChapter) {
          clearedSet.add(st.id);
        }
      }
      if (maxChapter >= 9) {
        // 开放到第九章终章（保留第九章最后一关可反复挑战，或一键全通）
        for (const st of ALL_STAGES) {
          if (st.chapter <= 8) clearedSet.add(st.id);
        }
      }
      next.clearedStageIds = Array.from(clearedSet);
      next.currentRegionId = moveToRegion;
      next.flags.prologueCompleted = true;
      return next;
    }, `已解锁至第 ${maxChapter} 章并移师【${REGIONS.find((r) => r.id === moveToRegion)?.name ?? moveToRegion}】！`);

  const boostTower = (delta: number) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.tower = next.tower ?? { highestFloor: 0, claimedMilestones: [] };
      next.tower.highestFloor += delta;
      return next;
    }, `试炼塔历史最高层已推进 +${delta} 层（当前可挑战第 ${(gameState.tower?.highestFloor ?? 0) + delta + 1} 层）！`);

  const boostReputation = (delta: number) =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.reputation = next.reputation ?? { benevolence: 0, prestige: 0, wisdom: 0 };
      next.reputation.benevolence += delta;
      next.reputation.prestige += delta;
      next.reputation.wisdom += delta;
      return next;
    }, `仁义 / 威望 / 智谋 各 +${delta}，侠名光环已即时生效！`);

  const spawnMerchantHere = () =>
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      const here = next.currentRegionId ?? 'heifeng';
      next.wanderingMerchant = rollWanderingMerchant([here], Math.random);
      return next;
    }, `已在本城召唤云游奇商【${REGIONS.find((r) => r.id === (gameState.currentRegionId ?? 'heifeng'))?.name}】！`);

  const refillEncountersAndOpen = () => {
    applyGmMutation((prev) => {
      const next = cloneState(prev);
      next.encounterCharges = 3;
      return next;
    }, '免费江湖游历次数已补满至 3 次！');
    onBack();
    doTriggerRoamingEncounter();
  };

  return (
    <div className="app-full-h fixed inset-0 z-40 flex flex-col overflow-hidden bg-[#efe6d2] text-[#1e1915] safe-top safe-bottom">
      <header className="shrink-0 border-b border-[#3a4254] bg-[#1b1f2c] px-4 py-2.5 text-[#fdf6e3] shadow">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Wrench className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-title text-base text-white">GM 开发者测试控制台</h2>
              <p className="text-[11px] text-[#cbd5e1]">
                所有变更立即生效并写入当前存档 · 方便快速测试全部系统与边界
              </p>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-4xl flex-1 space-y-3 overflow-y-auto px-3.5 py-3 text-xs">
        {/* 1. 资源与神装发放 */}
        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#6e3b12]">
            <Coins className="h-3.5 w-3.5 text-[#b8332a]" />
            一、铜钱 · 丹药 · 神装与秘卷
          </h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => addGold(99999)}
              className="rounded-xl bg-[#2a6f4e] px-2.5 py-2 font-bold text-white active:scale-95"
            >
              +99,999 铜钱
            </button>
            <button
              type="button"
              onClick={() => addYuanbao(1000)}
              className="rounded-xl bg-fuchsia-700 px-2.5 py-2 font-bold text-white active:scale-95"
            >
              +1,000 元宝
            </button>
            <button
              type="button"
              onClick={() => addYuanbao(5000)}
              className="rounded-xl bg-purple-800 px-2.5 py-2 font-bold text-white active:scale-95"
            >
              +5,000 元宝
            </button>
            <button
              type="button"
              onClick={addAllSupplies}
              className="rounded-xl border border-[#c68b2c] bg-[#fff8e6] px-2.5 py-2 font-extrabold text-[#6e3b12] active:scale-95"
            >
              补给+精石+解毒丹
            </button>
            <button
              type="button"
              onClick={addTopGearAndBooks}
              className="rounded-xl border border-purple-400 bg-purple-50 px-2.5 py-2 font-extrabold text-purple-900 active:scale-95"
            >
              紫金神装+全技能书
            </button>
            <button
              type="button"
              onClick={() => addGold(10000)}
              className="rounded-xl border border-emerald-400 bg-emerald-50 px-2.5 py-2 font-bold text-emerald-900 active:scale-95"
            >
              +10,000 铜钱
            </button>
          </div>
        </section>

        {/* 2. 队伍等级、品质与血量状态模拟 */}
        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#6e3b12]">
            <HeartPulse className="h-3.5 w-3.5 text-[#b8332a]" />
            二、出战队伍成长与状态模拟
          </h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            <button
              type="button"
              onClick={() => levelUpParty({ delta: 5 })}
              className="rounded-xl bg-[#1d4e89] px-2.5 py-2 font-bold text-white active:scale-95"
            >
              全队升级 +5 级
            </button>
            <button
              type="button"
              onClick={() => levelUpParty({ setTo: 38 })}
              className="rounded-xl bg-[#6b3fa0] px-2.5 py-2 font-bold text-white active:scale-95"
            >
              全队直达 Lv.38
            </button>
            <button
              type="button"
              onClick={maxPartyQuality}
              className="rounded-xl bg-amber-500 px-2.5 py-2 font-extrabold text-slate-950 active:scale-95"
            >
              全队晋升【神品】
            </button>
            <button
              type="button"
              onClick={() => setPartyVitals('full')}
              className="rounded-xl border border-emerald-500 bg-emerald-50 px-2.5 py-2 font-bold text-emerald-900 active:scale-95"
            >
              一键满血满气
            </button>
            <button
              type="button"
              onClick={() => setPartyVitals('half')}
              className="rounded-xl border border-amber-500 bg-amber-50 px-2.5 py-2 font-bold text-amber-900 active:scale-95"
            >
              模拟半血(测轮播)
            </button>
            <button
              type="button"
              onClick={() => setPartyVitals('injured')}
              className="rounded-xl border border-rose-500 bg-rose-50 px-2.5 py-2 font-bold text-rose-900 active:scale-95"
            >
              模拟重伤(1血)
            </button>
          </div>
        </section>

        {/* 3. 一键发名将与先天特性测试 */}
        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#6e3b12]">
              <UserPlus className="h-3.5 w-3.5 text-[#b8332a]" />
              三、一键发放名将（测羁绊 / 合魄 / 宿命气泡）
            </h3>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-400 bg-amber-50 px-2 py-1 text-[11px] font-extrabold text-amber-950">
              <input
                type="checkbox"
                checked={withLegendaryTrait}
                onChange={(e) => setWithLegendaryTrait(e.target.checked)}
                className="accent-[#b8332a]"
              />
              附带金色【天命奇才】
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {GM_RECRUIT_CANDIDATES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => recruitUnit(c.id)}
                className="rounded-lg border border-[#d4be94] bg-white px-2.5 py-1.5 text-xs font-bold text-[#1e1915] shadow-sm active:scale-95"
              >
                + {c.label}
              </button>
            ))}
            <button
              type="button"
              onClick={unlockAllCodex}
              className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-extrabold text-slate-950 active:scale-95"
            >
              ★ 点亮全名将谱
            </button>
          </div>
        </section>

        {/* 4. 章节进度、大地图与爬塔跳转 */}
        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#6e3b12]">
            <Swords className="h-3.5 w-3.5 text-[#b8332a]" />
            四、九章主线解锁 & 试炼塔跳层
          </h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => unlockChaptersUpTo(3, 'hulao')}
              className="rounded-xl border border-[#cbb794] bg-white px-2.5 py-2 font-bold text-[#1e1915] active:scale-95"
            >
              跳第3章·虎牢关
            </button>
            <button
              type="button"
              onClick={() => unlockChaptersUpTo(6, 'chibi')}
              className="rounded-xl border border-[#cbb794] bg-white px-2.5 py-2 font-bold text-[#1e1915] active:scale-95"
            >
              跳第6章·赤壁
            </button>
            <button
              type="button"
              onClick={() => unlockChaptersUpTo(9, 'jiutian')}
              className="rounded-xl bg-[#b8332a] px-2.5 py-2 font-extrabold text-white active:scale-95"
            >
              全开·九天玄女宫
            </button>
            <button
              type="button"
              onClick={() => boostTower(10)}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#273147] px-2.5 py-2 font-extrabold text-[#fde047] active:scale-95"
            >
              <Trophy className="h-3.5 w-3.5" />
              爬塔进度 +10 层
            </button>
          </div>
        </section>

        {/* 5. 声望、奇遇、游商与隐藏剧情触发 */}
        <section className="space-y-2 rounded-2xl border border-[#d8c8a8] bg-[#fcf8ee] p-3 shadow-sm">
          <h3 className="flex items-center gap-1.5 text-xs font-extrabold text-[#6e3b12]">
            <Sparkles className="h-3.5 w-3.5 text-[#b8332a]" />
            五、声望光环 · 游商 · 江湖奇遇测试
          </h3>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <button
              type="button"
              onClick={() => boostReputation(50)}
              className="rounded-xl bg-indigo-700 px-2.5 py-2 font-bold text-white active:scale-95"
            >
              三维声望各 +50
            </button>
            <button
              type="button"
              onClick={spawnMerchantHere}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-amber-600 px-2.5 py-2 font-bold text-white active:scale-95"
            >
              <Flame className="h-3.5 w-3.5" />
              本城召唤游商
            </button>
            <button
              type="button"
              onClick={refillEncountersAndOpen}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#2a6f4e] px-2.5 py-2 font-bold text-white active:scale-95"
            >
              <Compass className="h-3.5 w-3.5" />
              立即弹江湖奇遇
            </button>
            <button
              type="button"
              onClick={() => {
                onBack();
                openStory('hidden_stranger_gift');
              }}
              className="rounded-xl border border-[#c68b2c] bg-[#fff8e6] px-2.5 py-2 font-extrabold text-[#6e3b12] active:scale-95"
            >
              播《陌路赠贼》
            </button>
          </div>
        </section>
      </main>

      <footer className="shrink-0 border-t border-[#d8c8a8] bg-[#fcf8ee] px-3.5 py-2.5 shadow-lg">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={onBack}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border-2 border-[#c2ae89] bg-[#efe5cf] py-2.5 text-sm font-extrabold text-[#3d3227] active:scale-[0.98]"
          >
            <ArrowLeft className="h-4 w-4" />
            退出 GM 面板
          </button>
        </div>
      </footer>
    </div>
  );
}
